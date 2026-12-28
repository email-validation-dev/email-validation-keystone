// Answers, and the hour's count of checks for web requests: kept for an hour, per server process, under an HMAC-SHA-256 keyed with a random secret made at start, so an
// address is never kept (nor could be read back from a key). `unknown` answers are not kept.
import { createHmac, randomBytes } from 'node:crypto';
import { CACHE_MAX_ENTRIES, CACHE_SECONDS } from './constants.js';
import { addressKey } from './policy.js';
export function createMemory(options = {}) {
    const now = options.now ?? Date.now;
    const secret = options.secret ?? randomBytes(32);
    const answers = new Map();
    const ttl = CACHE_SECONDS * 1000;
    let requests = { n: 0, t: Number.NEGATIVE_INFINITY };
    return {
        /** The entry name of an address checked against `host` (`addressKey`). */
        entry: (host, email) => createHmac('sha256', secret)
            .update(`answer|${host}|${addressKey(email)}`)
            .digest('hex'),
        get(entry) {
            const hit = answers.get(entry);
            if (hit === undefined)
                return undefined;
            if (now() - hit.t >= ttl) {
                answers.delete(entry);
                return undefined;
            }
            const { t: _, ...answer } = hit;
            return answer;
        },
        /** Keeps an answer for an hour (never `unknown`); a full cache drops expired answers first, then the oldest. */
        keep(entry, answer) {
            if (answer.status === 'unknown')
                return;
            answers.delete(entry);
            answers.set(entry, { ...answer, t: now() });
            if (answers.size <= CACHE_MAX_ENTRIES)
                return;
            const t = now();
            for (const [k, v] of answers)
                if (t - v.t >= ttl)
                    answers.delete(k);
            for (const k of answers.keys()) {
                if (answers.size <= CACHE_MAX_ENTRIES)
                    break;
                answers.delete(k);
            }
        },
        /** Counts one check for a web request; false once the hour has `max` of them (0: no limit). */
        countRequest(max) {
            if (max === 0)
                return true;
            const t = now();
            if (t - requests.t >= ttl)
                requests = { n: 0, t };
            if (requests.n >= max)
                return false;
            requests.n += 1;
            return true;
        },
        /** For tests: how many answers are kept, and their entry names (hashes). */
        size: () => answers.size,
        entries: () => [...answers.keys()],
    };
}

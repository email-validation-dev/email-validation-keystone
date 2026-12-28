// One check of an address being saved, and what the settings make of it. It never throws: Keystone turns an error
// thrown in a hook into an "error occurred while running" failure, so every failure here is an outcome instead.
//
// Someone waits for the save, so it is one request with the API's shortest budget (5 s). An answer is kept for an hour
// (src/memory.ts), so the same address saved again, by anyone, costs no second credit; within one Keystone request
// (`context`) every answer, `unknown` and failures included, is reused for a minute, so the list hooks' resolveInput and
// validate, and a field and a list hook on the same address, make one call between them (a long-lived context, such as
// a script's, tries again after that minute). Logs carry API codes and request ids only, never an address or the key.
import { ApiError, validate } from './api.js';
import { isOurSide, knownAction, knownStatus, looksLikeAddress, refusedMessage, refuses, suggestedDomain, usableKey, } from './policy.js';
/** How long one request reuses an attempt after it settled, and how many it keeps. */
const REUSE_MS = 60_000;
const REUSE_MAX = 1000;
export function createChecker(deps) {
    const { memory, perRequest } = deps;
    const now = deps.now ?? Date.now;
    // once an hour per kind, so a busy sign-up form does not flood the log
    const warned = new Map();
    const warnOnce = (kind, log, message) => {
        const at = warned.get(kind);
        if (at !== undefined && now() - at < 3600_000)
            return;
        warned.set(kind, now());
        log(`[email-validation-org] ${message}`);
    };
    /** `max`: the hour's limit for a web request; 0 for code without one. */
    async function attempt(email, key, host, log, max) {
        const entry = memory.entry(host, email);
        const kept = memory.get(entry);
        if (kept !== undefined)
            return { answer: kept };
        if (!usableKey(key)) {
            warnOnce('key', log, 'no API key is set (EMAIL_VALIDATION_ORG_API_KEY): addresses are not checked.');
            return { failed: 'missing_key' };
        }
        if (!memory.countRequest(max)) {
            warnOnce('total', log, `the site reached its limit of ${max} checks this hour (hourlyTotal): addresses go through unchecked until it ends.`);
            return { failed: 'hourly_total' };
        }
        try {
            const result = await validate(email, { key, host, fetch: deps.fetch, now });
            const answer = {
                status: knownStatus(result.status),
                action: knownAction(result.action),
                reason: typeof result.reason === 'string' ? result.reason : undefined,
                at: now(),
                suggestedDomain: suggestedDomain(result.did_you_mean),
            };
            memory.keep(entry, answer);
            return { answer };
        }
        catch (e) {
            const code = e instanceof ApiError ? e.code : 'unexpected_response';
            const id = e instanceof ApiError && e.requestId !== undefined ? ` (request ${e.requestId})` : '';
            log(`[email-validation-org] an address could not be checked: ${code}${id}.`);
            return { failed: code };
        }
    }
    /**
     * @param value the field's value
     * @param settings what is refused
     * @param scope the Keystone request's context (answers are shared within it), or undefined
     * @param label true when the status is wanted even if nothing could be refused (a status field is written)
     */
    async function check(value, settings, scope, label, log) {
        try {
            const email = value.trim();
            if (!looksLikeAddress(email))
                return none(null, 'skipped');
            // nothing could be refused and nothing is written: no credit is spent
            if (!refuses(settings) && !label)
                return none(null, 'skipped');
            const { key, host } = deps.connection();
            if (host === null) {
                warnOnce('region', log, 'EMAIL_VALIDATION_ORG_REGION is set but is neither us nor eu: addresses are not checked.');
                return failed(settings, 'bad_region');
            }
            const max = isWebRequest(scope) ? settings.hourlyTotal : 0;
            let result;
            if (scope !== null && typeof scope === 'object') {
                let seen = perRequest.get(scope);
                if (seen === undefined) {
                    seen = new Map();
                    perRequest.set(scope, seen);
                }
                // a checker without a usable key (its own apiKey option) does not share a missing_key failure with one that has
                const name = `${memory.entry(host, email)}|${usableKey(key) ? 'key' : 'none'}`;
                const t = now();
                let shared = seen.get(name);
                if (shared?.at !== undefined && t - shared.at >= REUSE_MS)
                    shared = undefined;
                if (shared === undefined) {
                    if (seen.size >= REUSE_MAX) {
                        for (const [k, v] of seen)
                            if (v.at !== undefined && t - v.at >= REUSE_MS)
                                seen.delete(k);
                        if (seen.size >= REUSE_MAX)
                            seen.clear();
                    }
                    const fresh = {
                        pending: attempt(email, key, host, log, max),
                        at: undefined,
                    };
                    const settle = () => {
                        fresh.at = now();
                    };
                    fresh.pending.then(settle, settle);
                    seen.set(name, fresh);
                    shared = fresh;
                }
                result = await shared.pending;
            }
            else {
                result = await attempt(email, key, host, log, max);
            }
            // never refuses, also with failClosed: whoever uses up the limit must not shut the form for everyone else
            if ('failed' in result && result.failed === 'hourly_total')
                return none(null, 'hourly_total');
            if ('failed' in result)
                return failed(settings, result.failed);
            const { status, action, reason, at } = result.answer;
            // our side ran out of time or failed: a failed check, not an answer about the address (and no status to write)
            if (isOurSide(status, reason))
                return failed(settings, reason ?? 'internal_error');
            // `valid` is refused only for its action, and an `unknown` never for its action
            const stopped = settings.stopOnRemove && action === 'remove' && status !== 'unknown';
            const refuse = stopped || (status !== 'valid' && settings.refused.includes(status));
            return {
                status,
                action,
                reason: reason ?? null,
                checkedAt: new Date(at),
                message: refuse ? refusedMessage(settings, result.answer.suggestedDomain) : null,
                note: null,
            };
        }
        catch {
            // never: every step above returns an outcome; a bug here still lets the save through (or refuses, fail-closed)
            return failed(settings, 'unexpected_error');
        }
    }
    return { check };
}
/**
 * Whether a Keystone context is of a web request (`req`). A session changes nothing: where anyone can sign up, anyone has
 * one.
 */
function isWebRequest(scope) {
    if (scope === null || typeof scope !== 'object')
        return false;
    const { req } = scope;
    return req !== undefined && req !== null;
}
function failed(settings, note) {
    return none(settings.failClosed ? settings.uncheckedMessage : null, note);
}
/** No answer was used. */
function none(message, note) {
    return { status: null, action: null, reason: null, checkedAt: null, message, note };
}

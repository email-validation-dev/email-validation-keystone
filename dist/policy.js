// The options (checked when the Keystone config is built, so a typo stops Keystone at start instead of silently checking
// nothing), the settings in force, and small pure helpers: what a value must look like before it is sent, what one
// answer means, and the "did you mean" domain.
import { ACTIONS, DEFAULT_FIELD, DEFAULT_HOURLY_TOTAL, DEFAULT_MESSAGE, DEFAULT_REFUSED, DEFAULT_UNCHECKED_MESSAGE, ENV, HOSTS, OUR_SIDE_REASONS, REFUSABLE, STATUSES, } from './constants.js';
const CHECK_KEYS = [
    'apiKey',
    'region',
    'refuse',
    'stopOnRemove',
    'failClosed',
    'message',
    'uncheckedMessage',
    'hourlyTotal',
    'log',
];
/** The options that name a field an answer is written to. */
export const WRITTEN = ['statusField', 'actionField', 'reasonField', 'checkedAtField'];
const LIST_KEYS = [...CHECK_KEYS, 'field', ...WRITTEN, 'mode'];
const FIELD_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
const where = (text) => `email-validation-org: ${text}`;
/** Throws on an option that cannot be meant. */
export function checkOptions(options, list) {
    if (options === null || typeof options !== 'object' || Array.isArray(options)) {
        throw new Error(where('the options must be an object.'));
    }
    const o = options;
    const known = list ? LIST_KEYS : CHECK_KEYS;
    for (const key of Object.keys(o)) {
        if (!known.includes(key))
            throw new Error(where(`"${key}" is not an option (${known.join(', ')}).`));
    }
    if (o.apiKey !== undefined && typeof o.apiKey !== 'string') {
        throw new Error(where(`apiKey must be a string (better: set ${ENV.apiKey} in the server's environment).`));
    }
    if (evRegion(o.region) === null)
        throw new Error(where("region: 'us' or 'eu'."));
    if (o.refuse !== undefined)
        checkStatusList(o.refuse);
    for (const name of ['failClosed', 'stopOnRemove']) {
        if (o[name] !== undefined && typeof o[name] !== 'boolean')
            throw new Error(where(`${name} must be true or false.`));
    }
    for (const text of ['message', 'uncheckedMessage']) {
        const v = o[text];
        if (v !== undefined && (typeof v !== 'string' || v.trim() === '')) {
            throw new Error(where(`${text} must be a non-empty string.`));
        }
    }
    const total = o.hourlyTotal;
    if (total !== undefined && !(typeof total === 'number' && Number.isInteger(total) && total >= 0)) {
        throw new Error(where('hourlyTotal must be a whole number, 0 or more (0 turns the limit off).'));
    }
    if (o.log !== undefined && typeof o.log !== 'function')
        throw new Error(where('log must be a function.'));
    if (!list)
        return;
    for (const name of ['field', ...WRITTEN]) {
        const v = o[name];
        if (v !== undefined && (typeof v !== 'string' || !FIELD_KEY.test(v))) {
            throw new Error(where(`${name} must be a field key of the list, e.g. "email".`));
        }
    }
    if (o.mode !== undefined && o.mode !== 'refuse' && o.mode !== 'label') {
        throw new Error(where("mode: 'refuse' or 'label'."));
    }
    if (o.mode === 'label') {
        if (o.statusField === undefined)
            throw new Error(where("mode 'label' needs statusField (the field to write)."));
        if (o.refuse !== undefined || o.failClosed !== undefined || o.stopOnRemove !== undefined) {
            throw new Error(where("mode 'label' never refuses: leave refuse, stopOnRemove and failClosed out."));
        }
    }
    const used = [o.field ?? DEFAULT_FIELD];
    for (const name of WRITTEN) {
        if (o[name] === undefined)
            continue;
        if (used.includes(o[name]))
            throw new Error(where(`${name} must be another field than the email field and the others.`));
        used.push(o[name]);
    }
}
function checkStatusList(value) {
    const items = typeof value === 'string' ? value.split(',') : Array.isArray(value) ? value : null;
    if (items === null)
        throw new Error(where('refuse must be a list of statuses or a comma-separated string.'));
    if (typeof value === 'string' && value.trim() === '')
        return;
    for (const item of items) {
        const s = typeof item === 'string' ? item.trim().toLowerCase() : '';
        if (!REFUSABLE.includes(s)) {
            throw new Error(where(`refuse: "${String(item)}" is not one of ${REFUSABLE.join(', ')} (valid is never refused).`));
        }
    }
}
/** The statuses an option refuses, in REFUSABLE's order, without repeats. Undefined: the default; '' or []: none. */
export function refusedStatuses(option) {
    if (option === undefined || option === null)
        return [...DEFAULT_REFUSED];
    const items = typeof option === 'string' ? option.split(',') : Array.isArray(option) ? option : [];
    const wanted = new Set(items.filter((i) => typeof i === 'string').map((i) => i.trim().toLowerCase()));
    return REFUSABLE.filter((s) => wanted.has(s));
}
export function settingsFrom(o) {
    const refused = o.mode === 'label' ? [] : refusedStatuses(o.refuse);
    const stopOnRemove = o.mode !== 'label' && o.stopOnRemove === true;
    return {
        refused,
        stopOnRemove,
        failClosed: o.failClosed === true && (refused.length > 0 || stopOnRemove),
        message: o.message ?? DEFAULT_MESSAGE,
        uncheckedMessage: o.uncheckedMessage ?? DEFAULT_UNCHECKED_MESSAGE,
        hourlyTotal: o.hourlyTotal ?? DEFAULT_HOURLY_TOTAL,
    };
}
/** Whether anything could be refused at all. */
export const refuses = (s) => s.refused.length > 0 || s.stopOnRemove;
/** The region a setting names. Not set is `us`; `us` and `eu` count in any case, with spaces around. Null for any other
 * value, a blank one too: then nothing is checked. */
export function evRegion(value) {
    if (value === undefined)
        return 'us';
    const named = typeof value === 'string' ? value.trim().toLowerCase() : '';
    return named === 'us' || named === 'eu' ? named : null;
}
/**
 * The key and host in force: each environment variable that is set wins over the option (a blank key is no key). No host
 * for a region that is blank or neither `us` nor `eu`: nothing is sent then, instead of sending an address to the wrong region.
 */
export function connectionFrom(o, env) {
    const fromEnv = (name) => {
        const v = env[name];
        return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
    };
    const key = fromEnv(ENV.apiKey) ?? (typeof o.apiKey === 'string' ? o.apiKey.trim() : '');
    const region = evRegion(env[ENV.region] ?? o.region);
    return { key, host: region === null ? null : HOSTS[region] };
}
/** A key as the API takes it: non-empty, no whitespace anywhere. */
export function usableKey(value) {
    return typeof value === 'string' && /^\S+$/.test(value) && value.length <= 512;
}
/** A value shaped like an address (one @, a local part, a domain with a dot, no spaces): only those are sent. */
export function looksLikeAddress(value) {
    return value.length <= 254 && /^[^@\s]{1,64}@[^@\s.][^@\s]*\.[^@\s]+$/u.test(value);
}
/** One of the five statuses, or `unknown` for a status this version does not know (forward compatibility). */
export function knownStatus(value) {
    return STATUSES.includes(value) ? value : 'unknown';
}
/** One of our four actions, else null (never guessed from the status). */
export function knownAction(value) {
    return ACTIONS.includes(value) ? value : null;
}
/**
 * The key of an address: trimmed; before the `@` A to Z in lower case, the domain in lower case, but for characters whose
 * lower case differs between runtimes. Used to remember an answer and to ask whether two addresses are the same.
 */
export function addressKey(address) {
    const text = address.trim();
    const at = text.lastIndexOf('@') + 1;
    const name = text.slice(0, at).replace(/[A-Z]/g, (c) => c.toLowerCase());
    const domain = text.slice(at).replace(/[^\u0530-\u1dff\u1f00-\uffff]+/g, (typed) => typed.toLowerCase());
    const own = domain.includes('\u03c2') || domain !== domain.normalize('NFC');
    return name + (own ? `${text.slice(at)} ` : domain);
}
/** An `unknown` answer whose reason is our side's (a timeout, an internal error) is a failed check, not a verdict. */
export function isOurSide(status, reason) {
    return status === 'unknown' && OUR_SIDE_REASONS.includes(reason);
}
const HOSTNAME = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
/** The domain of the API's `did_you_mean` (only the part after the last @, if it is a plain host name), else undefined. */
export function suggestedDomain(didYouMean) {
    if (typeof didYouMean !== 'string')
        return undefined;
    const at = didYouMean.lastIndexOf('@');
    if (at === -1)
        return undefined;
    const domain = didYouMean
        .slice(at + 1)
        .trim()
        .toLowerCase();
    return HOSTNAME.test(domain) ? domain : undefined;
}
/** The message for a refused address: the configured one, plus "Did you mean @domain?" when the API suggested one. */
export function refusedMessage(settings, domain) {
    return domain === undefined ? settings.message : `${settings.message} Did you mean @${domain}?`;
}

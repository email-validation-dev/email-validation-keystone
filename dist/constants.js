// The API facts this integration needs. Nothing here is a secret.
export const VERSION = '1.1.5';
export const USER_AGENT = `email-validation-keystone/${VERSION}`;
/** Our two API hosts (same keys and credits). The key goes to these two origins and nowhere else. */
export const HOSTS = {
    us: 'https://api.email-validation.org',
    eu: 'https://api-eu.email-validation.org',
};
/** The five public statuses. */
export const STATUSES = ['valid', 'invalid', 'catch_all', 'unknown', 'disposable'];
/** What an answer says to do with the address. A `valid` answer can say `remove`: a known spam trap or complainer. */
export const ACTIONS = ['send', 'send_with_caution', 'remove', 'retry_later'];
/** The statuses that may be refused (`valid` never is), and those refused unless the options say otherwise. */
export const REFUSABLE = ['invalid', 'disposable', 'catch_all', 'unknown'];
export const DEFAULT_REFUSED = ['invalid', 'disposable'];
/** `unknown` reasons that are our side's, not the address's: a failed check, never a refusal of the address. */
export const OUR_SIDE_REASONS = ['timeout', 'internal_error'];
/** Seconds the API may spend on one check (its minimum; `validate_timeout_s`): someone is waiting for the save. */
export const CHECK_TIMEOUT_S = 5;
/** Milliseconds the integration waits for that answer, all in (the check's budget plus the round trip). */
export const CHECK_WIRE_MS = 8000;
/** The API's error codes; any other code reads as `unexpected_response`. */
export const ERROR_CODES = [
    'invalid_request',
    'unauthorized',
    'insufficient_credits',
    'forbidden',
    'forbidden_origin',
    'not_found',
    'conflict',
    'length_required',
    'payload_too_large',
    'rate_limited',
    'abuse_throttled',
    'key_daily_cap',
    'internal_error',
    'service_unavailable',
    'upstream_capacity',
];
/** How long an answer is kept (in this process's memory, under a keyed hash), and how many are kept at most. */
export const CACHE_SECONDS = 3600;
export const CACHE_MAX_ENTRIES = 10000;
/** Checks sent in an hour for web requests, signed in or not, all together, unless `hourlyTotal` says otherwise. */
export const DEFAULT_HOURLY_TOTAL = 500;
/** The message a refused address gets, whatever its status (it never says what the check found). */
export const DEFAULT_MESSAGE = 'This email address cannot be accepted. Please check it or use another one.';
/** What is said when the check could not be made and `failClosed` is on. */
export const DEFAULT_UNCHECKED_MESSAGE = 'This email address could not be checked right now. Please try again shortly.';
/** The environment variables; each, when set (not blank), wins over the option of the same meaning. */
export const ENV = {
    apiKey: 'EMAIL_VALIDATION_ORG_API_KEY',
    region: 'EMAIL_VALIDATION_ORG_REGION',
};
/** The field the list hooks check unless `field` says otherwise. */
export const DEFAULT_FIELD = 'email';

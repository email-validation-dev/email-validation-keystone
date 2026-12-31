export declare const VERSION = "1.1.5";
export declare const USER_AGENT = "email-validation-keystone/1.1.5";
/** Our two API hosts (same keys and credits). The key goes to these two origins and nowhere else. */
export declare const HOSTS: {
    readonly us: 'https://api.email-validation.org';
    readonly eu: 'https://api-eu.email-validation.org';
};
export type Region = keyof typeof HOSTS;
/** The five public statuses. */
export declare const STATUSES: readonly ['valid', 'invalid', 'catch_all', 'unknown', 'disposable'];
export type Status = (typeof STATUSES)[number];
/** What an answer says to do with the address. A `valid` answer can say `remove`: a known spam trap or complainer. */
export declare const ACTIONS: readonly ['send', 'send_with_caution', 'remove', 'retry_later'];
export type Action = (typeof ACTIONS)[number];
/** The statuses that may be refused (`valid` never is), and those refused unless the options say otherwise. */
export declare const REFUSABLE: readonly ['invalid', 'disposable', 'catch_all', 'unknown'];
export declare const DEFAULT_REFUSED: readonly ['invalid', 'disposable'];
/** `unknown` reasons that are our side's, not the address's: a failed check, never a refusal of the address. */
export declare const OUR_SIDE_REASONS: readonly ['timeout', 'internal_error'];
/** Seconds the API may spend on one check (its minimum; `validate_timeout_s`): someone is waiting for the save. */
export declare const CHECK_TIMEOUT_S = 5;
/** Milliseconds the integration waits for that answer, all in (the check's budget plus the round trip). */
export declare const CHECK_WIRE_MS = 8000;
/** The API's error codes; any other code reads as `unexpected_response`. */
export declare const ERROR_CODES: readonly ['invalid_request', 'unauthorized', 'insufficient_credits', 'forbidden', 'forbidden_origin', 'not_found', 'conflict', 'length_required', 'payload_too_large', 'rate_limited', 'abuse_throttled', 'key_daily_cap', 'internal_error', 'service_unavailable', 'upstream_capacity'];
/** How long an answer is kept (in this process's memory, under a keyed hash), and how many are kept at most. */
export declare const CACHE_SECONDS = 3600;
export declare const CACHE_MAX_ENTRIES = 10000;
/** Checks sent in an hour for web requests, signed in or not, all together, unless `hourlyTotal` says otherwise. */
export declare const DEFAULT_HOURLY_TOTAL = 500;
/** The message a refused address gets, whatever its status (it never says what the check found). */
export declare const DEFAULT_MESSAGE = "This email address cannot be accepted. Please check it or use another one.";
/** What is said when the check could not be made and `failClosed` is on. */
export declare const DEFAULT_UNCHECKED_MESSAGE = "This email address could not be checked right now. Please try again shortly.";
/** The environment variables; each, when set (not blank), wins over the option of the same meaning. */
export declare const ENV: {
    readonly apiKey: 'EMAIL_VALIDATION_ORG_API_KEY';
    readonly region: 'EMAIL_VALIDATION_ORG_REGION';
};
/** The field the list hooks check unless `field` says otherwise. */
export declare const DEFAULT_FIELD = "email";

import { type Action, type Status } from './constants.ts';
/** Where the integration's few log lines go (codes and request ids only, never an address or the key). */
export type Log = (message: string) => void;
/** The options of `emailField()` (and the base of the list hooks' options). */
export interface CheckOptions {
    /** Better left out: set EMAIL_VALIDATION_ORG_API_KEY in the server's environment (it wins over this option). */
    apiKey?: string;
    /** `'us'` (default) or `'eu'`; EMAIL_VALIDATION_ORG_REGION wins over it. */
    region?: 'us' | 'eu';
    /** The statuses refused: a list or `'invalid, disposable'` (default). `valid` never is; `[]` refuses none. */
    refuse?: string | readonly string[];
    /**
     * Also refuse every address whose answer has the action `remove`, whatever `refuse` lists: a known spam trap or
     * complainer is `valid` with `remove`. Default false (only `refuse` decides); turn it on in a new set-up.
     */
    stopOnRemove?: boolean;
    /** Refuse the address when the check cannot be made and something could be refused (default false). */
    failClosed?: boolean;
    /** The validation message for a refused address. */
    message?: string;
    /** The validation message when the check could not be made and `failClosed` is on. */
    uncheckedMessage?: string;
    /**
     * Checks sent in an hour for web requests, signed in or not, all together (default 500; 0: no limit). Past it nothing
     * is checked and the save goes on, also with `failClosed`. Code without a request (a script) is not counted.
     */
    hourlyTotal?: number;
    /** Where log lines go (default: a warning on the console). */
    log?: Log;
}
/** The options of `emailValidationHooks()`. */
export interface ListHookOptions extends CheckOptions {
    /** The list's email field (default `email`). */
    field?: string;
    /** A field the status the check found is written to (one of the five statuses, or null when not checked). */
    statusField?: string;
    /** Fields the rest of the answer is written to: the action, the reason (text) and the time of the check (timestamp). */
    actionField?: string;
    reasonField?: string;
    checkedAtField?: string;
    /** `'refuse'` (default): refuse per `refuse`. `'label'`: never refuse, only write `statusField`. */
    mode?: 'refuse' | 'label';
}
/** The options that name a field an answer is written to. */
export declare const WRITTEN: readonly ['statusField', 'actionField', 'reasonField', 'checkedAtField'];
/** Throws on an option that cannot be meant. */
export declare function checkOptions(options: unknown, list: boolean): void;
/** The statuses an option refuses, in REFUSABLE's order, without repeats. Undefined: the default; '' or []: none. */
export declare function refusedStatuses(option: unknown): Status[];
/** The settings in force (read when the config is built; the key and host are read at each check). */
export interface Settings {
    refused: readonly Status[];
    /** Every address with the action `remove` is refused too. */
    stopOnRemove: boolean;
    /** Refuse on a failed check: only when `failClosed` is on and something could be refused. */
    failClosed: boolean;
    message: string;
    uncheckedMessage: string;
    /** Checks an hour for web requests, all together; 0: no limit. */
    hourlyTotal: number;
}
export declare function settingsFrom(o: CheckOptions & {
    mode?: string;
}): Settings;
/** Whether anything could be refused at all. */
export declare const refuses: (s: Settings) => boolean;
export type Env = Record<string, string | undefined>;
/** The region a setting names. Not set is `us`; `us` and `eu` count in any case, with spaces around. Null for any other
 * value, a blank one too: then nothing is checked. */
export declare function evRegion(value: unknown): 'us' | 'eu' | null;
/**
 * The key and host in force: each environment variable that is set wins over the option (a blank key is no key). No host
 * for a region that is blank or neither `us` nor `eu`: nothing is sent then, instead of sending an address to the wrong region.
 */
export declare function connectionFrom(o: CheckOptions, env: Env): {
    key: string;
    host: string | null;
};
/** A key as the API takes it: non-empty, no whitespace anywhere. */
export declare function usableKey(value: unknown): value is string;
/** A value shaped like an address (one @, a local part, a domain with a dot, no spaces): only those are sent. */
export declare function looksLikeAddress(value: string): boolean;
/** One of the five statuses, or `unknown` for a status this version does not know (forward compatibility). */
export declare function knownStatus(value: unknown): Status;
/** One of our four actions, else null (never guessed from the status). */
export declare function knownAction(value: unknown): Action | null;
/**
 * The key of an address: trimmed; before the `@` A to Z in lower case, the domain in lower case, but for characters whose
 * lower case differs between runtimes. Used to remember an answer and to ask whether two addresses are the same.
 */
export declare function addressKey(address: string): string;
/** An `unknown` answer whose reason is our side's (a timeout, an internal error) is a failed check, not a verdict. */
export declare function isOurSide(status: Status, reason: unknown): boolean;
/** The domain of the API's `did_you_mean` (only the part after the last @, if it is a plain host name), else undefined. */
export declare function suggestedDomain(didYouMean: unknown): string | undefined;
/** The message for a refused address: the configured one, plus "Did you mean @domain?" when the API suggested one. */
export declare function refusedMessage(settings: Settings, domain: string | undefined): string;

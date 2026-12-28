import { type Action, type Status } from './constants.ts';
export interface Answer {
    status: Status;
    /** Our API's own action, or null when the answer had none this version knows. */
    action: Action | null;
    reason: string | undefined;
    /** When the API answered (milliseconds). */
    at: number;
    /** The domain of the API's suggested correction, when it made one (never the whole address). */
    suggestedDomain: string | undefined;
}
export interface MemoryOptions {
    /** Milliseconds, for tests. */
    now?: () => number;
    /** For tests: the HMAC key; random by default. */
    secret?: Buffer;
}
export declare function createMemory(options?: MemoryOptions): {
    /** The entry name of an address checked against `host` (`addressKey`). */
    entry: (host: string, email: string) => string;
    get(entry: string): Answer | undefined;
    /** Keeps an answer for an hour (never `unknown`); a full cache drops expired answers first, then the oldest. */
    keep(entry: string, answer: Answer): void;
    /** Counts one check for a web request; false once the hour has `max` of them (0: no limit). */
    countRequest(max: number): boolean;
    /** For tests: how many answers are kept, and their entry names (hashes). */
    size: () => number;
    entries: () => string[];
};
export type Memory = ReturnType<typeof createMemory>;

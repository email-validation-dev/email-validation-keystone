import { type Fetch } from './api.ts';
import type { Action, Status } from './constants.ts';
import type { Answer, Memory } from './memory.ts';
import { type Log, type Settings } from './policy.ts';
export interface Outcome {
    /** The status the API answered, or null when no answer was used. */
    status: Status | null;
    /** With a status: our API's action, the reason and the time of the answer (null when the answer had none). */
    action: Action | null;
    reason: string | null;
    checkedAt: Date | null;
    /** The validation message to add, or null when the save may go on. */
    message: string | null;
    /** Why no verdict was used: `skipped`, `missing_key`, `bad_region`, `hourly_total`, an API code, `timeout`, our side's `unknown` reason, … */
    note: string | null;
}
export type Attempt = {
    answer: Answer;
} | {
    failed: string;
};
/** Per Keystone request (its `context`): the answers, and failures, of that request's checks, by entry name; `at` is
 * when the attempt settled (undefined while it runs). */
export type PerRequest = WeakMap<object, Map<string, {
    pending: Promise<Attempt>;
    at: number | undefined;
}>>;
export interface CheckerDeps {
    memory: Memory;
    /** Shared by every checker of one instance, so a field and the list hooks reuse each other's answers. */
    perRequest: PerRequest;
    /** No host: the region is blank or neither `us` nor `eu`. */
    connection: () => {
        key: string;
        host: string | null;
    };
    fetch?: Fetch;
    now?: () => number;
}
export declare function createChecker(deps: CheckerDeps): {
    check: (value: string, settings: Settings, scope: unknown, label: boolean, log: Log) => Promise<Outcome>;
};
export type Checker = ReturnType<typeof createChecker>;

import { select, text } from '@keystone-6/core/fields';
import type { Fetch } from './api.ts';
import { type CheckOptions, type Env, type ListHookOptions } from './policy.ts';
type Operation = 'create' | 'update' | 'delete';
/** What Keystone passes a field-level validate hook (the part used here). */
export interface FieldValidateArgs {
    operation: Operation;
    resolvedFieldData?: unknown;
    itemField?: unknown;
    context?: unknown;
    addValidationError: (message: string) => void;
}
/** What Keystone passes a list-level validate hook (the part used here). */
export interface ListValidateArgs {
    operation: Operation;
    resolvedData?: object;
    item?: object;
    context?: unknown;
    addValidationError: (message: string) => void;
}
/** What Keystone passes a list-level resolveInput hook (the part used here). */
export interface ListResolveInputArgs {
    operation: 'create' | 'update';
    resolvedData: object;
    item?: object;
    context?: unknown;
    listKey?: string;
}
type Hook<A> = (args: A) => unknown;
/** `select()`'s config of string options (Keystone's `SelectFieldConfig` is a union with an integer branch). */
type StringSelectConfig = Extract<Parameters<typeof select>[0], {
    type?: 'string' | 'enum';
}>;
/** What `emailStatusField()` takes: anything but the options and their type. */
export type StatusFieldConfig = Omit<Partial<StringSelectConfig>, 'options' | 'type' | 'defaultValue'>;
type PerOperation<A, O extends string> = Partial<Record<O, Hook<A>>>;
/** The list hooks the integration returns (Keystone's `ListHooks`; your own other hooks are kept as they are). */
export interface EmailListHooks {
    validate: Required<PerOperation<ListValidateArgs, Operation>>;
    resolveInput?: Required<PerOperation<ListResolveInputArgs, 'create' | 'update'>>;
    [hook: string]: unknown;
}
export interface Deps {
    /** The environment; the process environment by default (read at each check, so a key set later is used). */
    env?: Env;
    fetch?: Fetch;
    now?: () => number;
    /** For tests: the answer cache's HMAC key. */
    secret?: Buffer;
}
export declare function createEmailValidation(deps?: Deps): {
    emailField: (config?: Parameters<typeof text>[0], options?: CheckOptions) => ReturnType<typeof text>;
    emailValidationHooks: <Hooks = EmailListHooks>(options?: ListHookOptions, own?: object) => Hooks;
    emailStatusField: (config?: StatusFieldConfig) => import("@keystone-6/core/fields").FieldTypeFunc;
    emailActionField: (config?: StatusFieldConfig) => import("@keystone-6/core/fields").FieldTypeFunc;
};
export {};

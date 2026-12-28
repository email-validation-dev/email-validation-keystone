// The Keystone 6 side: a `text` field that checks the address saved into it (a field-level `hooks.validate`), list hooks
// for a list with an email field (`hooks.validate`, and `hooks.resolveInput` to write a status field), and a ready-made
// status field. Written against @keystone-6/core 8.3.0 (dist/getContext-*.js, dist/resolve-hooks-*.js,
// dist/non-null-graphql-*.js; MIT):
// - `hooks.validate` is a function (create, update and delete) or `{ create, update, delete }`; a field-level hook runs
//   for every field of the list on every operation, also when the field is not in the input, after the field's built-in
//   checks (isRequired, match, length) and before the list-level hook. `addValidationError(msg)` collects messages that
//   Keystone throws together ("You provided invalid data for this operation."); an error thrown by a hook is reported
//   instead as an "error occurred while running" failure, so nothing here throws.
// - `hooks.resolveInput` (list level) runs after the fields' and returns the whole resolvedData that validate then sees
//   and the database gets; a key it sets for a field that was not in the input is written too.
// - On update `item` / `itemField` is the stored row / value; on create they are undefined. One Keystone request has one
//   `context`, also across the items of a createMany.
import { select, text } from '@keystone-6/core/fields';
import { createChecker } from './checker.js';
import { ACTIONS, DEFAULT_FIELD, STATUSES } from './constants.js';
import { createMemory } from './memory.js';
import { addressKey, checkOptions, connectionFrom, refuses, settingsFrom, } from './policy.js';
// the default log: Keystone gives hooks no logger of its own
const defaultLog = (message) => console.warn(message);
function perOperation(hook, operations) {
    if (typeof hook === 'function')
        return Object.fromEntries(operations.map((o) => [o, hook]));
    if (hook !== null && typeof hook === 'object')
        return hook;
    return {};
}
/** Two values are the same address (an unchanged address is not checked again). */
function sameAddress(a, b) {
    return typeof a === 'string' && typeof b === 'string' && addressKey(a) === addressKey(b);
}
const asData = (value) => (value !== null && typeof value === 'object' ? value : {});
/** Whether a field holds nothing: what Keystone gives for one left out is null, or an empty text in a plain `text()`. */
const isEmpty = (value) => value === undefined || value === null || value === '';
/** What stands in a field that must hold something when there is no answer. */
const NO_ANSWER = Object.freeze({
    status: 'unknown',
    action: 'retry_later',
    reason: 'not_checked',
    checkedAt: '',
});
/**
 * What to write to `field` for a part the answer does not have (no check was made, or the address was cleared), so that
 * Keystone's own checks never stop the save for it. Asked of the field itself, as Keystone holds it (`__internal.lists` of
 * the context, @keystone-6/core 8 and 9): null where the field takes it; else an empty text; a field that must hold
 * something gets a word (`NO_ANSWER`), and a time the time of the try. Undefined, so nothing is written, when the field
 * cannot be read or none of its options fits.
 */
function emptyFor(part, field, args, nowMs) {
    try {
        const lists = asData(asData(asData(args.context).__internal).lists);
        const found = asData(asData(asData(lists[args.listKey ?? '']).fields)[field]);
        const db = asData(found.dbField);
        if (typeof db.kind !== 'string')
            return undefined;
        const required = asData(asData(found.ui).createView).isRequired === true;
        if (db.mode !== 'required' && !required)
            return null;
        if (db.scalar === 'DateTime')
            return new Date(nowMs);
        const meta = asData(typeof found.getAdminMeta === 'function' ? found.getAdminMeta() : undefined);
        if (Array.isArray(meta.options)) {
            return meta.options.some((o) => asData(o).value === NO_ANSWER[part]) ? NO_ANSWER[part] : undefined;
        }
        if (db.scalar !== 'String')
            return undefined;
        const min = asData(asData(meta.validation).length).min;
        return required || (typeof min === 'number' && min > 0) ? NO_ANSWER[part] : '';
    }
    catch {
        return undefined;
    }
}
export function createEmailValidation(deps = {}) {
    const memory = createMemory({ now: deps.now, secret: deps.secret });
    const perRequest = new WeakMap();
    /** The fields the log has already named (`List.field`): no word for an empty answer could be found for them. */
    const named = new Set();
    const checkerFor = (options) => createChecker({
        memory,
        perRequest,
        connection: () => connectionFrom(options, deps.env ?? process.env),
        fetch: deps.fetch,
        now: deps.now,
    });
    /**
     * A Keystone `text` field that checks the address saved into it: on create, and on update when the address changed.
     * Your own `hooks.validate` on the field runs first; Keystone's built-in checks (isRequired, match, length) before both.
     */
    function emailField(config = {}, options = {}) {
        checkOptions(options, false);
        const settings = settingsFrom(options);
        const log = options.log ?? defaultLog;
        const checker = checkerFor(options);
        const hooks = asData(config.hooks);
        const own = perOperation(hooks.validate, ['create', 'update', 'delete']);
        const ours = async (args) => {
            const value = args.resolvedFieldData;
            if (typeof value !== 'string')
                return;
            if (args.operation === 'update' && sameAddress(value, args.itemField))
                return;
            const out = await checker.check(value, settings, args.context, false, log);
            if (out.message !== null)
                args.addValidationError(out.message);
        };
        const validate = {
            create: async (args) => {
                await own.create?.(args);
                await ours(args);
            },
            update: async (args) => {
                await own.update?.(args);
                await ours(args);
            },
            delete: async (args) => {
                await own.delete?.(args);
            },
        };
        return text({ ...config, hooks: { ...hooks, validate } });
    }
    /**
     * List hooks for a list with an email field (a `User` list): the address is checked on create, and on update when it
     * changed; a refused one gets a validation message (`mode: 'refuse'`, the default), and with `statusField`,
     * `actionField`, `reasonField` or `checkedAtField` the answer is written to those fields (`mode: 'label'` only writes). Pass your own list hooks as `own`: they are kept,
     * and your `resolveInput` and `validate` run before the integration's.
     */
    function emailValidationHooks(options = {}, own = {}) {
        checkOptions(options, true);
        const field = options.field ?? DEFAULT_FIELD;
        /** Each field an answer is written to, with the part of the answer it takes. */
        const written = [
            [options.statusField, 'status'],
            [options.actionField, 'action'],
            [options.reasonField, 'reason'],
            [options.checkedAtField, 'checkedAt'],
        ].filter((pair) => pair[0] !== undefined);
        const label = written.length > 0;
        const settings = settingsFrom(options);
        const log = options.log ?? defaultLog;
        const checker = checkerFor(options);
        const ownHooks = asData(own);
        const ownValidate = perOperation(ownHooks.validate, ['create', 'update', 'delete']);
        const ownResolve = perOperation(ownHooks.resolveInput, [
            'create',
            'update',
        ]);
        /** The address to check, or undefined: on create any string, on update a string other than the stored one. */
        const toCheck = (operation, data, item) => {
            const value = data[field];
            if (typeof value !== 'string' || operation === 'delete')
                return undefined;
            if (operation === 'update' && sameAddress(value, asData(item)[field]))
                return undefined;
            return value;
        };
        const validateFor = (operation) => async (args) => {
            await ownValidate[operation]?.(args);
            if (!refuses(settings))
                return;
            const value = toCheck(operation, asData(args.resolvedData), args.item);
            if (value === undefined)
                return;
            const out = await checker.check(value, settings, args.context, label, log);
            if (out.message !== null)
                args.addValidationError(out.message);
        };
        /** The data with an answer (or none) in the fields named; a field gets no key when nothing fits it, and the log says so. */
        const withAnswer = (data, answer, args) => {
            const out = { ...data };
            for (const [name, part] of written) {
                const value = answer[part] ?? emptyFor(part, name, args, (deps.now ?? Date.now)());
                if (value !== undefined)
                    out[name] = value;
                else if (!named.has(`${args.listKey}.${name}`)) {
                    named.add(`${args.listKey}.${name}`);
                    log(`[email-validation-org] the field "${name}" was left as it is: it could not be read, or nothing fits it. ` +
                        'While addresses cannot be checked, it can hold the answer for an earlier address.');
                }
            }
            return out;
        };
        const resolveFor = (operation) => async (args) => {
            const resolved = ownResolve[operation] === undefined ? args.resolvedData : await ownResolve[operation](args);
            const data = asData(resolved);
            if (!label)
                return resolved;
            const value = toCheck(operation, data, args.item);
            if (value === undefined) {
                // the address was cleared: the old answer no longer applies
                const stored = asData(args.item)[field];
                if (operation === 'update' && data[field] === null && stored !== null && stored !== undefined) {
                    return withAnswer(data, {}, args);
                }
                // no address at all: only a field that must hold something, and holds nothing, gets its word
                if (operation === 'create' && written.some(([name]) => isEmpty(data[name]))) {
                    return { ...withAnswer(data, {}, args), ...Object.fromEntries(Object.entries(data).filter(([, v]) => v)) };
                }
                return resolved;
            }
            const out = await checker.check(value, settings, args.context, true, log);
            const { status, action, reason, checkedAt } = out;
            return withAnswer(data, { status, action, reason, checkedAt }, args);
        };
        const hooks = {
            ...ownHooks,
            validate: {
                create: validateFor('create'),
                update: validateFor('update'),
                delete: async (args) => {
                    await ownValidate.delete?.(args);
                },
            },
        };
        if (label)
            hooks.resolveInput = { create: resolveFor('create'), update: resolveFor('update') };
        return hooks;
    }
    /**
     * A field for the status found (`statusField`): a nullable `select` of the five statuses, written only by the list
     * hooks. Its options, its type, and its absence from the GraphQL create and update inputs stay as they are (so no one
     * sets it through the API); your other settings (`ui`, `graphql`, `db.map`, …) are merged in.
     */
    const emailStatusField = (config = {}) => answerField(STATUSES, config);
    /** A field for the action (`actionField`), made like {@link emailStatusField}: one of our API's four actions. */
    const emailActionField = (config = {}) => answerField(ACTIONS, config);
    function answerField(values, config) {
        const { db, graphql, ui, validation: _, ...rest } = asData(config);
        return select({
            ...rest,
            type: 'string',
            options: values.map((value) => ({ label: value, value })),
            db: { ...asData(db), isNullable: true },
            graphql: { ...asData(graphql), omit: { ...asData(asData(graphql).omit), create: true, update: true } },
            ui: {
                ...asData(ui),
                createView: { ...asData(asData(ui).createView), fieldMode: 'hidden' },
                itemView: { fieldMode: 'read', ...asData(asData(ui).itemView) },
            },
        });
    }
    return { emailField, emailValidationHooks, emailStatusField, emailActionField };
}

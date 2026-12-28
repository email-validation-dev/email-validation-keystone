# email-validation.org for Keystone 6

Checks email addresses with the email-validation.org API when Keystone saves them, in Keystone's `validate` hooks on the
server: a `text` field used as an email (`emailField()`), or list hooks for a typical `User` list
(`emailValidationHooks()`). By default a definite `invalid` or `disposable` address is refused with a validation message;
the list hooks can instead only write the status found to a field (`mode: 'label'`). A check that cannot be made lets
the save through unless you set `failClosed`.

## Where the API key lives

On the server only, in the environment:

| Variable | What | Default |
| --- | --- | --- |
| `EMAIL_VALIDATION_ORG_API_KEY` | The API key (dashboard → API keys; the "Validate addresses" permission is enough). Wins over the `apiKey` option. | none |
| `EMAIL_VALIDATION_ORG_REGION` | `eu` sends checks to the EU host (same keys and credits), `us` to the US host. Wins over the `region` option. Left blank, or with any other word, nothing is sent. | `us` |

The key is read at each check (not when the config is built), goes only to `https://api.email-validation.org` or
`https://api-eu.email-validation.org` in the `Authorization: Bearer` header, and a redirect is never followed. Never put
it in a file in your repository. Without a key nothing is sent, saves go through (with `failClosed`, addresses that could
be refused are refused) and the log gets one warning an hour.

## Install

Keystone 6 with `@keystone-6/core` 9, or 8.2.0 or later (8 removed `validateInput`; the integration uses `hooks.validate`).
**On a version before 9? Please update it.** Older ones have [published
weaknesses](https://github.com/keystonejs/keystone/security/advisories), in Keystone itself and not in this package. Name only the
packages your `package.json` has:

- First to the newest 8:
  `npm install @keystone-6/core@8 @keystone-6/auth@10 @keystone-6/fields-document@11 @keystone-6/cloudinary@10`.
- Then to 9, as one weakness is mended only there:
  `npm install @keystone-6/core@9 @keystone-6/auth@11 @keystone-6/fields-document@12 @keystone-6/cloudinary@11`.
  9 is a new major version and changes sign-in and some fields: [our setup
  guide](https://email-validation.org/docs/guides/keystone/) links Keystone's own steps for it.

The package is ESM with its types. Your database settings (`db`) stay as they are; the example leaves them out:

```bash
npm install @email-validation/keystone
```

```ts
// keystone.ts
import { config, list } from '@keystone-6/core';
import { allowAll } from '@keystone-6/core/access';
import { text } from '@keystone-6/core/fields';
import { emailField, emailStatusField, emailValidationHooks } from '@email-validation/keystone';

export default config({
  // db: your project's own database settings
  lists: {
    // a field that refuses invalid and disposable addresses
    Lead: list({
      access: allowAll,
      fields: {
        name: text(),
        email: emailField({ validation: { isRequired: true }, isIndexed: 'unique' }, { stopOnRemove: true }),
      },
    }),
    // a User list that refuses them and keeps the status found
    User: list({
      access: allowAll,
      fields: {
        name: text({ validation: { isRequired: true } }),
        email: text({ validation: { isRequired: true }, isIndexed: 'unique' }),
        emailStatus: emailStatusField(),
      },
      hooks: emailValidationHooks({ stopOnRemove: true, statusField: 'emailStatus' }),
    }),
  },
});
```

Use either `emailField()` or the list hooks on one address, not both:
both would add a message (they share one API call). For a list defined on its own (outside `config({ lists })`, without
`satisfies Lists`), name the hooks' type: `emailValidationHooks<ListHooks<Lists.User.TypeInfo>>({ … })` (`ListHooks`
from `@keystone-6/core/types`).

## A field: `emailField()`

`emailField(config?, options?)` is Keystone's `text(config)` with a field-level `hooks.validate` added. Every `text`
setting works as usual (`validation`, `isIndexed`, `db`, `ui`, …); your own `hooks.validate` on it is kept and runs first,
and Keystone's built-in checks (`isRequired`, `match`, `length`) run before both. A refused address gets one message on the
field, e.g. `User.email: This email address cannot be accepted. Please check it or use another one.` When the API
suggests a correction, the message adds only its domain: `Did you mean @gmail.com?`.

### Options (both builders)

| Option | What | Default |
| --- | --- | --- |
| `refuse` | Statuses refused (`invalid`, `disposable`, `catch_all`, `unknown`; `valid` only by `stopOnRemove`), a list or `'invalid, disposable'`; `[]` refuses nothing and sends nothing | `['invalid', 'disposable']` |
| `stopOnRemove` | Also refuse every address whose answer has the action `remove`, whatever `refuse` lists: a known spam trap or complainer is `valid` with `remove`. Never for an `unknown` | `false` (on in the sample) |
| `failClosed` | Refuse the address when the check cannot be made (no key, an API error, a time-out); only when something could be refused; an address past `hourlyTotal` still goes through | `false` |
| `message` | The message for a refused address | "This email address cannot be accepted. Please check it or use another one." |
| `uncheckedMessage` | The message when the check could not be made and `failClosed` is on | "This email address could not be checked right now. Please try again shortly." |
| `hourlyTotal` | The most checks in an hour for all web requests together, signed in or not. Past it nothing is checked and the save goes on, also with `failClosed`. `0`: no limit. Code without a request (a script, a seed) is not counted. | `500` |
| `apiKey` | The key, if it cannot come from the environment | none |
| `region` | `'us'` or `'eu'` | `'us'` |
| `log` | `(message) => void` for the integration's few log lines (API codes and request ids, never an address or the key) | `console.warn` |

A typo (an unknown option, a status that does not exist) stops Keystone at start instead of silently checking nothing.

## A User list: `emailValidationHooks()`

`emailValidationHooks(options?, ownHooks?)` returns list hooks: `validate` (create and update) refuses as above, with the
message on the list (`User: …`); with `statusField`, `resolveInput` (create and update) writes the status found to that
field. Your own list hooks go in `ownHooks`: they are all kept, and your `resolveInput` and `validate` run before the
integration's (so an address you trim or lower-case is the one checked).

| Option | What | Default |
| --- | --- | --- |
| `field` | The list's email field | `email` |
| `statusField` | A field the status found is written to: one of the five statuses (`valid`, `invalid`, `catch_all`, `unknown`, `disposable`) | none |
| `actionField`, `reasonField`, `checkedAtField` | Fields the action (`send`, `send_with_caution`, `remove`, `retry_later`), the reason (text) and the time of the check (a `timestamp`) are written to | none |
| `mode` | `'refuse'`: refuse per `refuse` (and write `statusField` if set). `'label'`: never refuse, only write the fields (`refuse`, `stopOnRemove` and `failClosed` are then not allowed) | `'refuse'` |

plus the options of both builders above.

**No answer never stops a save** (unless `failClosed`). When the address was not checked, the integration asks each field, as
Keystone holds it (`context.__internal.lists`, 8 and 9), what it takes: null, else an empty text (a plain `text()` is not
nullable). A field that must hold something (`isRequired`, a minimum length, `isNullable: false` on a select or timestamp)
gets the status `unknown`, the action `retry_later`, the reason `not_checked` or the time of the try. A field it cannot read
gets nothing written, and the log names it once: an earlier answer can still stand in it. A `match` of your own must take an
empty text and these words, or it stops the save.

`emailStatusField(config?)` is a ready-made status field: a nullable `select` of the five statuses, left out of the
GraphQL create and update inputs (so no one can set it through the API) and read-only in the admin UI. Your `config`
(`ui`, `graphql`, `db.map`, …) is merged in, but the options, their type, `db.isNullable` and the omit from the inputs
stay. `emailActionField(config?)` is the same for the action. A field of your own works too if it takes those five strings, and is left out of the inputs.

Labelling only:

```ts
hooks: emailValidationHooks({ mode: 'label', statusField: 'emailStatus' }),
```

## When the API is called

- On create, when the field holds a value shaped like an address; on update, only when the address changed (case and
  surrounding spaces ignored). Never on delete, never for another field's update.
- Not at all when nothing could be refused and nothing is written (`refuse: []` without `statusField`).
- Once per address per Keystone request: the list hooks' `resolveInput` and `validate`, a field and list hooks, and the
  items of one `createMany` share one answer (for a minute: a long-lived context, such as a script's, then asks again).
- Answers are kept in the server's memory for an hour under an HMAC-SHA-256 of the host and the address (A to Z and the domain in lower case),
  keyed with a random secret made at start (never the address itself); `unknown` answers are not kept. At most 10,000.
- One request per check, with the API's shortest budget (5 seconds) and 8 seconds in all: someone is waiting for the save.
- An `unknown` whose reason is our side's (`timeout`, `internal_error`) counts as a check not made, not as an answer
  (nothing refused unless `failClosed`; the status field gets null).
- Keystone runs a field's built-in checks (`match`, `length`) in the same pass as its hooks, and the list's
  `resolveInput` before any check: an address that a built-in check refuses can still cost a check.
- Nothing here throws: Keystone reports an error thrown in a hook as a failed operation, so every failure is handled as
  a check not made.

A public `createUser` (a sign-up open to anyone) can spend credits on every new address: set the key's "Daily credit cap"
(dashboard → API keys) as the ceiling. `hourlyTotal` limits all web
requests to 500 checks an hour together, counted per server process. A stranger can use those up: until the hour ends
every address then goes through unchecked, also with `failClosed`, so nobody can shut your sign-up. There is no limit per
visitor. An import through the admin UI counts too: raise the option for a large one.

## Licence

MIT: see [LICENSE](LICENSE) (copyright Email Validation LLC).

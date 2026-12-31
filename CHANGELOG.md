# Changelog

## [1.1.5] - 2026-12-31

- Security fixes. Please update to 1.1.5.

## [1.1.4] - 2026-12-28

- Comments only. No change in behaviour.

## [1.1.3] - 2026-12-24

- Security fixes. Please update to 1.1.3.

## [1.1.1] - 2026-12-24

- Security fixes. Please update to 1.1.1.

## [1.1.0] - 2026-12-23

- Runs on `@keystone-6/core` 9 too: creates, updates and deletes were run in real 8.3.0 and 9.0.0 projects.
- New option `stopOnRemove`: also refuses every address whose answer has the action `remove`, whatever `refuse` lists. A
  known spam trap or complainer comes back as `valid` with `remove`. Off when it is absent; to turn it on, add
  `stopOnRemove: true` to the options.
- New options `actionField`, `reasonField` and `checkedAtField` beside `statusField`, and `emailActionField()`, a ready field
  for the action.
- A region in the environment that is blank or neither `us` nor `eu`: no address is sent anywhere, and the log says so.
- A download from the setup guide.

## [1.0.0] - 2026-12-23

- `emailField(config, options)`: Keystone's `text` field with a field-level `hooks.validate` that checks the address on
  create, and on update when it changed; your own validate hook runs first.
- `emailValidationHooks(options, ownHooks)`: list hooks for a `User` list: `validate` refuses (invalid and disposable by
  default, an empty list refuses nothing), `resolveInput` writes the status found to `statusField`; `mode: 'label'` only
  writes it. `emailStatusField()`: a nullable select of the five statuses, not writable through the API.
- One neutral message for a refused address, with only the suggested domain in a "Did you mean" line; a check that cannot
  be made lets the save through unless `failClosed` (and only where something would be refused); nothing throws.
- The key from `EMAIL_VALIDATION_ORG_API_KEY` (or `apiKey`), only to our two API hosts, no redirects; answers kept an hour
  under a keyed hash (`unknown` not kept) and shared within one Keystone request.

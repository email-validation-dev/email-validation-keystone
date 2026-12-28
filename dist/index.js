// email-validation.org for Keystone 6: `emailField()` (a text field that checks the address saved into it),
// `emailValidationHooks()` (list hooks: refuse, or write the answer) and `emailStatusField()` / `emailActionField()` (fields
// for it).
// The key comes from EMAIL_VALIDATION_ORG_API_KEY (or the apiKey option), read at each check, on the server only.
import { createEmailValidation } from './keystone.js';
export { ACTIONS, DEFAULT_MESSAGE, DEFAULT_UNCHECKED_MESSAGE, STATUSES, VERSION, } from './constants.js';
/** One instance per server process: the field and the list hooks share its answer cache. */
export const { emailField, emailValidationHooks, emailStatusField, emailActionField } = createEmailValidation();

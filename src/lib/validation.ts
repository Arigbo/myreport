/** Same pattern as isValidEmail() in firestore.rules, so the app never lets through what the database refuses. */
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const isEmail = (value: string) => value.length <= 320 && EMAIL_RE.test(value);

/** Limits enforced by the server and explained in the interface. */
export const TITLE_MAX_LENGTH = 200;
export const IMPORT_MAX_BYTES = 200 * 1024;
export const IMPORT_MAX_LABEL = '200 KB';

/** Sent by each tab so the server can detect that another tab switched user. */
export const ACTING_USER_HEADER = 'X-Draftspace-User';

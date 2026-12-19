/** Hosting allows 4.5 MB per request, so the limit stays a little under that. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const ACCEPTED_FILES = ".pdf,.doc,.docx,.txt";
export const TOO_BIG = "This file is over 4 MB. Save a smaller copy and add it again.";

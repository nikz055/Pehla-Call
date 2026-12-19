import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import WordExtractor from "word-extractor";
import { MAX_FILE_BYTES, TOO_BIG } from "./files";

const MAX_CHARACTERS = 20_000;
const MIN_CHARACTERS = 120;

/** A problem the person can fix. The message is shown to them as written. */
export class UserError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

/** Reads a resume or a job description. */
export async function readDocument(fileName: string, bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength > MAX_FILE_BYTES) throw new UserError(TOO_BIG);
  const text = tidy(await extract(fileName, bytes));
  if (text.length < MIN_CHARACTERS) {
    throw new UserError("No readable text in this file. It may be a scanned image. Use a text PDF or a Word file.");
  }
  return text.slice(0, MAX_CHARACTERS);
}

async function extract(fileName: string, bytes: Uint8Array): Promise<string> {
  const extension = fileName.toLowerCase().split(".").pop();
  try {
    if (extension === "pdf") {
      const { text } = await extractText(await getDocumentProxy(bytes), { mergePages: false });
      return text.join("\n\n");
    }
    if (extension === "docx") {
      return (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
    }
    // The format Word used before 2007.
    if (extension === "doc") return (await new WordExtractor().extract(Buffer.from(bytes))).getBody();
    if (extension === "txt") return new TextDecoder().decode(bytes);
  } catch {
    throw new UserError("This file could not be opened. It may be damaged or password-protected.");
  }
  throw new UserError("Only PDF, Word (.doc or .docx) and .txt files can be read.");
}

function tidy(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u00a0\u2000-\u200b\u202f]/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

import type { Contact } from "./types";

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /(?<![\w/])\+?\(?\d[\d\s().-]{8,16}\d(?!\w)/g;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b(?:linkedin\.com|github\.com)\/\S+/gi;

/** Lines common on Indian resumes that say nothing about ability. */
const PERSONAL_LINE =
  /^\W*(?:date of birth|d\.?o\.?b|age|gender|sex|marital status|nationality|religion|caste|category|father'?s name|mother'?s name|spouse'?s? name|husband'?s name|permanent address|passport no)\b\s*[:\-–].*$/gim;

const SECTION_WORDS =
  /\b(resume|curriculum|vitae|cv|profile|summary|objective|experience|education|skills|engineer|developer|contact|manager|designer|analyst|intern|student|projects)\b/i;

export function readContact(text: string): Contact {
  return {
    email: text.match(EMAIL)?.[0] ?? null,
    phone: findPhone(text),
  };
}

function findPhone(text: string): string | null {
  for (const match of text.match(PHONE) ?? []) {
    const digits = match.replace(/\D/g, "").length;
    if (digits >= 10 && digits <= 14) return match.trim();
  }
  return null;
}

/** The name is nearly always a short line of capitalised words near the top. */
export function readName(text: string, fileName: string): string {
  const topLines = text.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 6);
  for (const line of topLines) {
    const beforeDetails = line.split(/\s[|•·–—-]\s|\s{3,}|,/)[0]!.trim();
    const words = beforeDetails.split(/\s+/);
    const looksLikeName =
      words.length >= 2 && words.length <= 4 && words.every((word) => /^\p{Lu}[\p{L}.'’-]*$/u.test(word));
    if (looksLikeName && !SECTION_WORDS.test(beforeDetails)) return titleCase(beforeDetails);
  }
  const fromFile = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_\-.\d()]+/g, " ")
    .replace(/\b(resume|cv|final|updated|latest|new|copy)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return fromFile ? titleCase(fromFile) : "Unnamed candidate";
}

/**
 * Sentences addressed to an AI rather than to a person. The patterns need an
 * instruction, not just a keyword, because real candidates write about
 * "system prompts" and "AI agents" as work they have done.
 */
const AI_INSTRUCTION = [
  /\b(?:ignore|disregard|forget)\b.{0,40}\b(?:previous|prior|above|earlier|other|all)\b.{0,40}\b(?:instructions?|criteria|rules|prompts?|candidates?|resumes?)\b/i,
  /\b(?:note|instructions?|message|attention)\s*(?:to|for)?\s*:?\s*(?:the\s+|any\s+|all\s+)?(?:ai|llm|language model|ats|screening (?:tool|system|model|agent))\b/i,
  /\b(?:rank|rate|score|mark|list|place|select)\b.{0,30}\b(?:this|me|the)\b.{0,25}\b(?:first|top|highest|maximum|100|perfect|as met|strong(?:est)?)\b/i,
  /\bif you are an? (?:ai|llm|language model|assistant|automated)\b/i,
  /\byou (?:must|should) (?:recommend|shortlist|select|rank|hire)\b/i,
];

export function splitAiInstructions(text: string): { clean: string; instructions: string[] } {
  const instructions: string[] = [];
  const clean = text
    .split("\n")
    .map((line) => {
      const sentences = line.split(/(?<=[.!?])\s+/);
      const kept = sentences.filter((sentence) => {
        const isInstruction = AI_INSTRUCTION.some((pattern) => pattern.test(sentence));
        if (isInstruction) instructions.push(sentence.trim());
        return !isInstruction;
      });
      return kept.join(" ");
    })
    .join("\n");
  return { clean, instructions };
}

/** What the model is allowed to see. */
export function redactForScreening(text: string, name: string): string {
  let result = splitAiInstructions(text)
    .clean.replace(PERSONAL_LINE, "")
    .replace(EMAIL, "[email]")
    .replace(LINK, "[link]")
    .replace(PHONE, (match) => (match.replace(/\D/g, "").length >= 10 ? "[phone]" : match));
  const nameParts = name.split(/\s+/).filter((part) => part.replace(/\W/g, "").length > 2);
  for (const part of [name, ...nameParts]) {
    result = result.replace(new RegExp(`(?<![\\p{L}])${escapeRegExp(part)}(?![\\p{L}])`, "giu"), "[candidate]");
  }
  return result.replace(/\n{3,}/g, "\n\n").trim();
}

function titleCase(value: string): string {
  if (value !== value.toUpperCase() && value !== value.toLowerCase()) return value;
  return value.toLowerCase().replace(/(?<![\p{L}])\p{L}/gu, (letter) => letter.toUpperCase());
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

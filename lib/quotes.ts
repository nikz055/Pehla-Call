/**
 * Finds a quote inside a resume while ignoring differences that PDF extraction
 * and models introduce: case, whitespace, line breaks, bullets and punctuation.
 * Returns positions in the original text so the screen can highlight them.
 */
export type Span = { start: number; end: number };

const MIN_LETTERS = 3;

export function locateQuote(text: string, quote: string): Span[] {
  const haystack = lettersOnly(text);
  const spans: Span[] = [];
  let from = 0;
  for (const part of quote.split(/\.{3,}|…/)) {
    const needle = lettersOnly(part).letters;
    if (needle.length === 0) continue;
    if (needle.length < MIN_LETTERS) return [];
    const at = findWholeWords(haystack, needle, text, from);
    if (at === -1) return [];
    const last = at + needle.length - 1;
    spans.push({ start: haystack.positions[at]!, end: haystack.positions[last]! + 1 });
    from = last + 1;
  }
  return spans;
}

/** Stops "Java" from matching inside "JavaScript". */
function findWholeWords(haystack: Letters, needle: string, text: string, from: number): number {
  let at = haystack.letters.indexOf(needle, from);
  while (at !== -1) {
    const start = haystack.positions[at]!;
    const end = haystack.positions[at + needle.length - 1]!;
    const startsWord = start === 0 || !isLetter(text[start - 1]!);
    const endsWord = end === text.length - 1 || !isLetter(text[end + 1]!);
    if (startsWord && endsWord) return at;
    at = haystack.letters.indexOf(needle, at + 1);
  }
  return -1;
}

type Letters = { letters: string; positions: number[] };

function lettersOnly(text: string): Letters {
  let letters = "";
  const positions: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]!;
    if (!isLetter(character)) continue;
    // Some letters lowercase to two characters, which would shift every position.
    letters += character.toLowerCase()[0];
    positions.push(index);
  }
  return { letters, positions };
}

function isLetter(character: string): boolean {
  return /[\p{L}\p{N}+#]/u.test(character);
}

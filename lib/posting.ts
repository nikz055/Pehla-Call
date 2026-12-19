import { silenceCounts } from "./ranking";
import type { Candidate, Posting, Requirement, Role } from "./types";

const MAX_QUESTIONS = 3;
const VALID_DAYS = 30;

/**
 * Picks what the application form should ask. Once resumes are in, it asks
 * about the must-haves they most often leave out. Before that, the heaviest.
 */
export function chooseQuestions(requirements: Requirement[], candidates: Candidate[]): string[] {
  const silence = silenceCounts(candidates, requirements);
  return requirements
    .filter((requirement) => requirement.kind === "must" && requirement.question)
    .sort((a, b) => (silence.get(b.id) ?? 0) - (silence.get(a.id) ?? 0) || b.weight - a.weight)
    .slice(0, MAX_QUESTIONS)
    .map((requirement) => requirement.id);
}

/** The model sometimes writes a made-up address. Only our own link may go out. */
export function endWithLink(text: string): string {
  const body = text.replace(/\{link\}|(?:https?:\/\/|www\.)\S+/gi, "").replace(/[ \t]+(?=\n|$)/g, "").trim();
  return `${body} {link}`;
}

/** Markup that makes the page eligible for Google's job results. */
export function jobPostingJsonLd(role: Role, posting: Posting): Record<string, unknown> {
  const country = posting.facets.country === "IN" ? "IN" : posting.facets.country === "US" ? "US" : null;
  const posted = role.publishedAt ?? Date.now();
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: role.title,
    description: postingHtml(posting),
    datePosted: isoDay(posted),
    validThrough: isoDay(posted + VALID_DAYS * 86_400_000),
    directApply: true,
    hiringOrganization: { "@type": "Organization", name: role.company || "Confidential" },
    ...(posting.facets.remote && {
      jobLocationType: "TELECOMMUTE",
      ...(country && { applicantLocationRequirements: { "@type": "Country", name: country } }),
    }),
    ...(posting.facets.city && {
      jobLocation: {
        "@type": "Place",
        address: { "@type": "PostalAddress", addressLocality: posting.facets.city, ...(country && { addressCountry: country }) },
      },
    }),
  };
}

export const SECTIONS = [
  ["responsibilities", "What you'll do"],
  ["mustHave", "What you need"],
  ["niceToHave", "Good to have"],
  ["offer", "What you get"],
] as const;

export function postingText(posting: Posting, link: string): string {
  const sections = SECTIONS.filter(([key]) => posting[key].length > 0).map(
    ([key, title]) => `${title}\n${posting[key].map((line) => `- ${line}`).join("\n")}`,
  );
  return [posting.headline, posting.intro, ...sections, `Apply: ${link}`].join("\n\n");
}

function postingHtml(posting: Posting): string {
  const sections = SECTIONS.filter(([key]) => posting[key].length > 0).map(
    ([key, title]) => `<p>${title}</p><ul>${posting[key].map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
  );
  return `<p>${escapeHtml(posting.intro)}</p>${sections.join("")}`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function isoDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

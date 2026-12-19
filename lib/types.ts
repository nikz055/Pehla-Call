import { z } from "zod";

export const requirementSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(2).max(80),
  detail: z.string().trim().max(300),
  kind: z.enum(["must", "nice"]),
  weight: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** What to ask a candidate whose resume is silent on this. */
  question: z.string().trim().max(240),
});
export type Requirement = z.infer<typeof requirementSchema>;

/**
 * `unverified` is never returned by the model. Our code assigns it when the
 * model quotes something that is not in the resume.
 */
export type Verdict = "met" | "partial" | "not_stated" | "contradicted" | "unverified";

export type Finding = {
  requirementId: string;
  verdict: Verdict;
  quote: string;
  note: string;
};

export type Contact = { email: string | null; phone: string | null };

export type CallBrief = {
  opener: string;
  questions: { question: string; listenFor: string }[];
  emailSubject: string;
  emailBody: string;
};

export type Decision = { action: "call" | "pass"; reason: string; at: number };

export type CandidateState = "waiting" | "reading" | "screened" | "failed";

export type Candidate = {
  id: string;
  roleId: string;
  name: string;
  contact: Contact;
  fileName: string;
  source: "upload" | "applied";
  text: string;
  /** Sentences in the resume that were written to steer an AI. Removed before screening. */
  aiInstructions: string[];
  state: CandidateState;
  error: string | null;
  headline: string;
  findings: Finding[];
  callBrief: CallBrief | null;
  decision: Decision | null;
  createdAt: number;
};

export type PostingFacets = {
  family: "tech" | "marketing" | "mortgage_finance" | "sales" | "operations" | "other";
  /** Every level the description is open to. */
  levels: ("intern" | "entry" | "mid" | "senior")[];
  country: "IN" | "US" | "other";
  remote: boolean;
  city: string | null;
};

export type Posting = {
  headline: string;
  intro: string;
  responsibilities: string[];
  mustHave: string[];
  niceToHave: string[];
  offer: string[];
  /** Facts applicants expect that the JD does not contain. */
  missing: string[];
  wording: { phrase: string; why: string; suggestion: string }[];
  linkedin: string;
  message: string;
  facets: PostingFacets;
  /** Requirements the application form asks about directly. */
  askIds: string[];
};

export type Role = {
  id: string;
  title: string;
  company: string;
  jd: string;
  requirements: Requirement[];
  slots: number;
  posting: Posting | null;
  publishedAt: number | null;
  isSample: boolean;
  createdAt: number;
};

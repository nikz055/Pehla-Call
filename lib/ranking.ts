import type { Candidate, Finding, Requirement, Verdict } from "./types";

/**
 * The model only judges evidence. Everything about order is decided here, in
 * plain arithmetic, so the same findings always give the same list.
 */
export type Lane = "call" | "next" | "ask" | "pass";

export const LANE_NAME: Record<Lane, string> = {
  call: "Call first",
  next: "Next in line",
  ask: "Ask before deciding",
  pass: "Not now",
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  met: "Shown",
  partial: "Partly shown",
  not_stated: "Not mentioned",
  unverified: "Quote not found",
  contradicted: "Conflicts",
};

export type Ranked = {
  candidate: Candidate;
  lane: Lane;
  score: number;
  reason: string;
  /** Must-haves the resume doesn't fully show, worth raising with the candidate. */
  toAsk: Requirement[];
};

const POINTS: Record<Verdict, number> = {
  met: 1,
  partial: 0.5,
  not_stated: 0,
  unverified: 0,
  contradicted: 0,
};

const MUST_HAVE_MULTIPLIER = 2;
/** Silent on more than this share of the must-haves is a mismatch, not a question. */
const MAX_SILENT_SHARE = 1 / 3;
/** How much of the must-haves the resume has to show, by weight. A mention counts half. */
const SHOWN_ENOUGH_TO_CALL = 0.75;
const SHOWN_ENOUGH_TO_ASK = 0.5;

export function rankCandidates(
  candidates: Candidate[],
  requirements: Requirement[],
  slots: number,
): Ranked[] {
  const assessed = candidates
    .filter((candidate) => candidate.state === "screened")
    .map((candidate) => assess(candidate, requirements))
    .sort(strongestFirst);

  let openSlots = slots - assessed.filter((entry) => entry.lane === "call" && isPinned(entry)).length;
  for (const entry of assessed) {
    if (entry.lane !== "call" || isPinned(entry)) continue;
    if (openSlots > 0) openSlots -= 1;
    else entry.lane = "next";
  }
  return assessed;
}

function assess(candidate: Candidate, requirements: Requirement[]): Ranked {
  const verdicts = new Map(candidate.findings.map((finding) => [finding.requirementId, finding.verdict]));
  const verdictOf = (requirement: Requirement) => verdicts.get(requirement.id) ?? "not_stated";
  const musts = requirements.filter((requirement) => requirement.kind === "must");
  return {
    candidate,
    score: shareShown(requirements, verdictOf),
    toAsk: musts.filter((must) => isSilent(verdictOf(must)) || verdictOf(must) === "partial"),
    ...place(candidate, musts, verdictOf),
  };
}

type VerdictOf = (requirement: Requirement) => Verdict;

function shareShown(requirements: Requirement[], verdictOf: VerdictOf): number {
  const earned = requirements.reduce((sum, item) => sum + worth(item) * POINTS[verdictOf(item)], 0);
  return earned / total(requirements);
}

function total(requirements: Requirement[]): number {
  return requirements.reduce((sum, item) => sum + worth(item), 0);
}

function worth(requirement: Requirement): number {
  return requirement.weight * (requirement.kind === "must" ? MUST_HAVE_MULTIPLIER : 1);
}

function place(candidate: Candidate, musts: Requirement[], verdictOf: VerdictOf): { lane: Lane; reason: string } {
  if (candidate.decision) {
    const verb = candidate.decision.action === "call" ? "You moved them to your calls" : "You passed";
    const why = candidate.decision.reason ? `: ${candidate.decision.reason}` : "";
    return { lane: candidate.decision.action, reason: verb + why };
  }
  const conflicts = musts.filter((must) => verdictOf(must) === "contradicted");
  if (conflicts.length > 0) {
    return { lane: "pass", reason: `Resume conflicts with a must-have: ${names(conflicts)}` };
  }
  const silent = musts.filter((must) => isSilent(verdictOf(must)));
  const shown = shareShown(musts, verdictOf);
  if (silent.length > 0) {
    return total(silent) / total(musts) <= MAX_SILENT_SHARE && shown >= SHOWN_ENOUGH_TO_ASK
      ? { lane: "ask", reason: `Resume doesn't say: ${names(silent)}` }
      : { lane: "pass", reason: `No evidence for: ${names(silent)}` };
  }
  const partials = musts.filter((must) => verdictOf(must) === "partial");
  if (shown < SHOWN_ENOUGH_TO_CALL) {
    return { lane: "ask", reason: `Mentions but doesn't show: ${names(partials)}` };
  }
  return {
    lane: "call",
    reason: partials.length === 0
      ? `Shows all ${musts.length} must-haves`
      : `Shows ${musts.length - partials.length} of ${musts.length} must-haves, and part of: ${names(partials)}`,
  };
}

/** How many screened resumes say nothing about each requirement. */
export function silenceCounts(candidates: Candidate[], requirements: Requirement[]): Map<string, number> {
  const screened = candidates.filter((candidate) => candidate.state === "screened");
  return new Map(
    requirements.map((requirement) => [
      requirement.id,
      screened.filter((candidate) => isSilent(findingFor(candidate, requirement.id)?.verdict ?? "not_stated")).length,
    ]),
  );
}

export function findingFor(candidate: Candidate, requirementId: string): Finding | undefined {
  return candidate.findings.find((finding) => finding.requirementId === requirementId);
}

export function isSilent(verdict: Verdict): boolean {
  return verdict === "not_stated" || verdict === "unverified";
}

function isPinned(entry: Ranked): boolean {
  return entry.candidate.decision?.action === "call";
}

function strongestFirst(a: Ranked, b: Ranked): number {
  return (
    Number(isPinned(b)) - Number(isPinned(a)) ||
    b.score - a.score ||
    a.candidate.createdAt - b.candidate.createdAt ||
    a.candidate.id.localeCompare(b.candidate.id)
  );
}

function names(requirements: Requirement[]): string {
  return requirements.map((requirement) => requirement.label).join(", ");
}

import { findingFor, rankCandidates, type Lane, type Ranked } from "./ranking";
import type { Candidate, Requirement, Verdict } from "./types";

/** Every number on the dashboard comes from here, counted from the screened resumes. Nothing is estimated. */
export type Coverage = { requirement: Requirement; shown: number; partly: number; silent: number; conflicts: number };
export type Unlock = { requirement: Requirement; more: number };

export type Insights = {
  screened: number;
  lanes: Record<Lane, number>;
  ready: number;
  averageMustHaves: number;
  coverage: Coverage[];
  unlocks: Unlock[];
  strength: { from: number; to: number; people: string[] }[];
  quotesChecked: number;
  quotesRejected: number;
  steering: number;
  overruled: number;
  applied: number;
};

const STRENGTH_BANDS = 5;

export function summarise(candidates: Candidate[], requirements: Requirement[], slots: number): Insights {
  const ranked = rankCandidates(candidates, requirements, slots);
  const people = ranked.map((entry) => entry.candidate);
  const verdicts = people.flatMap((person) => requirements.map((item) => findingFor(person, item.id)?.verdict ?? "not_stated"));
  const count = (...wanted: Verdict[]) => verdicts.filter((verdict) => wanted.includes(verdict)).length;
  const musts = requirements.filter((item) => item.kind === "must");
  const mustsShown = people.flatMap((person) => musts.filter((item) => findingFor(person, item.id)?.verdict === "met")).length;

  return {
    screened: people.length,
    lanes: countLanes(ranked),
    ready: readyCount(ranked),
    averageMustHaves: people.length === 0 ? 0 : mustsShown / people.length,
    coverage: requirements.map((item) => coverageOf(item, people)),
    unlocks: findUnlocks(candidates, requirements, slots),
    strength: strengthBands(ranked),
    quotesChecked: count("met", "partial", "contradicted", "unverified"),
    quotesRejected: count("unverified"),
    steering: people.filter((person) => person.aiInstructions.length > 0).length,
    overruled: people.filter((person) => person.decision).length,
    applied: people.filter((person) => person.source === "applied").length,
  };
}

export function countLanes(ranked: Ranked[]): Record<Lane, number> {
  const lanes: Record<Lane, number> = { call: 0, next: 0, ask: 0, pass: 0 };
  for (const entry of ranked) lanes[entry.lane] += 1;
  return lanes;
}

function readyCount(ranked: Ranked[]): number {
  return ranked.filter((entry) => entry.lane === "call" || entry.lane === "next").length;
}

function coverageOf(requirement: Requirement, people: Candidate[]): Coverage {
  const tally = { requirement, shown: 0, partly: 0, silent: 0, conflicts: 0 };
  for (const person of people) {
    const verdict = findingFor(person, requirement.id)?.verdict ?? "not_stated";
    if (verdict === "met") tally.shown += 1;
    else if (verdict === "partial") tally.partly += 1;
    else if (verdict === "contradicted") tally.conflicts += 1;
    else tally.silent += 1;
  }
  return tally;
}

/** Reruns the ranking with each must-have relaxed, to show which one costs the most people. */
function findUnlocks(candidates: Candidate[], requirements: Requirement[], slots: number): Unlock[] {
  const now = readyCount(rankCandidates(candidates, requirements, slots));
  const musts = requirements.filter((item) => item.kind === "must");
  // With one must-have left, relaxing it would leave nothing to judge by.
  if (musts.length < 2) return [];
  return musts
    .map((must) => {
      const relaxed = requirements.map((item) => (item === must ? { ...item, kind: "nice" as const } : item));
      return { requirement: must, more: readyCount(rankCandidates(candidates, relaxed, slots)) - now };
    })
    .filter((unlock) => unlock.more > 0)
    .sort((a, b) => b.more - a.more);
}

function strengthBands(ranked: Ranked[]): Insights["strength"] {
  const size = 100 / STRENGTH_BANDS;
  const bands = Array.from({ length: STRENGTH_BANDS }, (_, index) => ({
    from: index * size, to: (index + 1) * size, people: [] as string[],
  }));
  for (const { score, candidate } of ranked) {
    bands[Math.min(STRENGTH_BANDS - 1, Math.floor(score * STRENGTH_BANDS))]!.people.push(candidate.name);
  }
  return bands;
}

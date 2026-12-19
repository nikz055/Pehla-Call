import { Check, CircleSlash, Contrast, Minus, X, type LucideIcon } from "lucide-react";
import { findingFor, VERDICT_LABEL } from "@/lib/ranking";
import type { Candidate, Requirement, Verdict } from "@/lib/types";

const ICON: Record<Verdict, LucideIcon> = { met: Check, partial: Contrast, not_stated: Minus, unverified: CircleSlash, contradicted: X };

export function VerdictPill({ verdict }: { verdict: Verdict }) {
  const Icon = ICON[verdict];
  return <span className={`pill verdict-${verdict}`}><Icon /> {VERDICT_LABEL[verdict]}</span>;
}

export function VerdictIcon({ verdict }: { verdict: Verdict }) {
  const Icon = ICON[verdict];
  return <span className={`verdict-icon verdict-${verdict}`} aria-hidden="true"><Icon /></span>;
}

/** One segment per must-have, so rows can be compared at a glance. */
export function MustHaveMeter({ candidate, requirements }: { candidate: Candidate; requirements: Requirement[] }) {
  const musts = requirements.filter((requirement) => requirement.kind === "must");
  const verdictOf = (id: string) => findingFor(candidate, id)?.verdict ?? "not_stated";
  const shown = musts.filter((must) => verdictOf(must.id) === "met").length;
  return (
    <span className="meter">
      <span className="meter-bars" aria-hidden="true">
        {musts.map((must) => (
          <span key={must.id} className={`verdict-${verdictOf(must.id)}`} title={`${must.label}: ${VERDICT_LABEL[verdictOf(must.id)].toLowerCase()}`} />
        ))}
      </span>
      <span>{shown} of {musts.length}</span>
    </span>
  );
}

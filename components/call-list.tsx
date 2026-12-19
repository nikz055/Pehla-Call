"use client";
import { useEffect, useState } from "react";
import { Download, LoaderCircle, Minus, Plus, SlidersHorizontal, TriangleAlert, X } from "lucide-react";
import { downloadCallList } from "@/lib/csv";
import { countLanes } from "@/lib/insights";
import { LANE_NAME, type Lane, type Ranked } from "@/lib/ranking";
import type { Candidate, Requirement, Role } from "@/lib/types";
import { CandidateFile } from "./candidate-file";
import { LaneBar } from "./charts";
import type { Reading } from "./role-workspace";
import { Upload, type Problem } from "./upload";
import { MustHaveMeter } from "./verdict";
import { WeightPicker } from "./weight-picker";

const LANES: Lane[] = ["call", "next", "ask", "pass"];
const LANE_HELP: Record<Lane, string> = {
  call: "Strongest first.",
  next: "They meet the brief. They're here because your calls are full.",
  ask: "Good signs, but the resume leaves something out. One message settles it.",
  pass: "Each has the reason. Move anyone you disagree about.",
};
const MAX_SLOTS = 50;

type Props = {
  role: Role;
  candidates: Candidate[];
  ranked: Ranked[];
  reading: Reading;
  onAdjust: (change: { requirements?: Requirement[]; slots?: number }) => void;
  onRefresh: () => Promise<void>;
  onAnswered: (candidateId: string) => void;
};

export function CallList({ role, candidates, ranked, reading, onAdjust, onRefresh, onAnswered }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Lane | null>(null);
  const [showPriorities, setShowPriorities] = useState(false);
  const [problems, setProblems] = useState<Problem[]>([]);
  // On a wide screen the first person is open already. On a narrow one the panel covers the list, so it waits.
  const open = ranked.find((entry) => entry.candidate.id === openId) ?? ranked[0];
  const lanes = countLanes(ranked);
  const unread = candidates.filter((candidate) => candidate.state === "waiting" || candidate.state === "reading");
  const failed = candidates.filter((candidate) => candidate.state === "failed");

  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && setOpenId(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);

  const upload = <Upload roleId={role.id} empty={candidates.length === 0} onAdded={onRefresh} onProblems={setProblems} />;
  if (candidates.length === 0) {
    return <main className="calls-empty"><h1>{role.title}</h1>{upload}<Problems problems={problems} onClose={() => setProblems([])} /></main>;
  }

  return (
    <main className={`calls${openId ? " has-open" : ""}`}>
      <div className="list-side">
        <header className="stage-head">
          <div><p className="eyebrow">{role.company || "Call list"}</p><h1>{role.title}</h1></div>
          <div className="row">
            <button type="button" onClick={() => downloadCallList(role, ranked)} disabled={ranked.length === 0}><Download /> Download</button>
            {upload}
          </div>
        </header>

        <section className="summary">
          <div className="summary-top">
            <div className="stepper">
              <span>I can make</span>
              <button type="button" className="icon" aria-label="One call fewer" disabled={role.slots <= 1} onClick={() => onAdjust({ slots: role.slots - 1 })}><Minus /></button>
              <input
                type="number" min={1} max={MAX_SLOTS} value={role.slots} aria-label="Calls you can make"
                onChange={(event) => {
                  const slots = Math.round(Number(event.target.value));
                  if (slots >= 1 && slots <= MAX_SLOTS) onAdjust({ slots });
                }}
              />
              <button type="button" className="icon" aria-label="One call more" disabled={role.slots >= MAX_SLOTS} onClick={() => onAdjust({ slots: role.slots + 1 })}><Plus /></button>
              <span>{role.slots === 1 ? "call" : "calls"}</span>
            </div>
            <button type="button" className="quiet" aria-expanded={showPriorities} onClick={() => setShowPriorities(!showPriorities)}>
              <SlidersHorizontal /> Priorities
            </button>
          </div>
          {showPriorities && (
            <div className="priorities">
              <p className="soft">Change what matters and the list reorders straight away. No resume is read again.</p>
              {role.requirements.map((requirement) => (
                <div key={requirement.id} className="priority">
                  <span>{requirement.label}{requirement.kind === "nice" && <small>Nice to have</small>}</span>
                  <WeightPicker
                    requirement={requirement}
                    onChange={(weight) => onAdjust({
                      requirements: role.requirements.map((item) => (item.id === requirement.id ? { ...item, weight } : item)),
                    })}
                  />
                </div>
              ))}
            </div>
          )}
          <LaneBar lanes={lanes} />
          <div className="filters" role="group" aria-label="Show">
            <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)}>All <span>{ranked.length}</span></button>
            {LANES.filter((lane) => lanes[lane] > 0).map((lane) => (
              <button key={lane} type="button" aria-pressed={filter === lane} onClick={() => setFilter(filter === lane ? null : lane)}>
                <i className={`fill-${lane}`} /> {LANE_NAME[lane]} <span>{lanes[lane]}</span>
              </button>
            ))}
          </div>
        </section>

        <Problems problems={problems} onClose={() => setProblems([])} />
        {unread.length > 0 && reading.status !== "stopped" && (
          <div className="card reading" role="status">
            <p><LoaderCircle className="spin" /> <span>
              Read {candidates.length - unread.length} of {candidates.length}.
              {reading.status === "pausing" && " The AI service is busy. Carrying on in 20 seconds."}
            </span></p>
            <progress max={candidates.length} value={candidates.length - unread.length} aria-label="Resumes read" />
            <div className="reading-names">{unread.slice(0, 4).map((person) => <span key={person.id}>{person.name}</span>)}</div>
          </div>
        )}
        {(reading.status === "stopped" || failed.length > 0) && (
          <div className="alert" role="alert">
            <TriangleAlert />
            <p>{reading.status === "stopped" ? reading.error : `${failed.length} ${failed.length === 1 ? "resume" : "resumes"} couldn't be read by the AI: ${failed.map((item) => item.name).join(", ")}.`}</p>
            <button type="button" onClick={reading.retry}>Try again</button>
          </div>
        )}

        {LANES.filter((lane) => filter === null || filter === lane).map((lane) => {
          const entries = ranked.filter((entry) => entry.lane === lane);
          if (entries.length === 0 && (lane !== "call" || unread.length > 0)) return null;
          return (
            <section key={lane} className="lane">
              <h2>{LANE_NAME[lane]}</h2>
              <p className="soft">{lane === "call" ? callHelp(entries.length, role.slots) : LANE_HELP[lane]}</p>
              <ol>
                {entries.map((entry, index) => (
                  <li key={entry.candidate.id} style={{ viewTransitionName: `person-${entry.candidate.id}` }}>
                    <button type="button" className="person" aria-pressed={entry === open} onClick={() => setOpenId(entry.candidate.id)}>
                      <span className={`avatar tone-${lane}`}>{lane === "call" ? index + 1 : initials(entry.candidate.name)}</span>
                      <span className="person-text">
                        <strong>{entry.candidate.name}{entry.candidate.aiInstructions.length > 0 && <span className="pill tone-alert">Wrote to the AI</span>}</strong>
                        <span>{rowText(entry)}</span>
                      </span>
                      <MustHaveMeter candidate={entry.candidate} requirements={role.requirements} />
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
      {open && (
        <>
          <button type="button" className="scrim" aria-label="Close" onClick={() => setOpenId(null)} />
          <div className="file-side">
            <CandidateFile
              key={open.candidate.id} entry={open} requirements={role.requirements}
              onRefresh={onRefresh} onAnswered={onAnswered} onClose={() => setOpenId(null)}
            />
          </div>
        </>
      )}
    </main>
  );
}

function Problems({ problems, onClose }: { problems: Problem[]; onClose: () => void }) {
  if (problems.length === 0) return null;
  return (
    <div className="alert" role="status">
      <TriangleAlert />
      <div>
        <p><strong>{problems.length === 1 ? "1 file wasn't added" : `${problems.length} files weren't added`}</strong></p>
        <ul className="problems">{problems.map((problem, index) => <li key={index}><strong>{problem.file}</strong> {problem.message}</li>)}</ul>
      </div>
      <button type="button" className="icon" aria-label="Dismiss" onClick={onClose}><X /></button>
    </div>
  );
}

/** For people worth calling, what they did says more than "meets the brief" on every row. */
function rowText({ lane, reason, candidate }: Ranked): string {
  const isPick = lane === "call" || lane === "next";
  return isPick && !candidate.decision && candidate.headline ? candidate.headline : reason;
}

function callHelp(found: number, slots: number): string {
  if (found === 0) return "Nobody shows enough of the must-haves yet. Start with “Ask before deciding”.";
  if (found < slots) return `Only ${found} ${found === 1 ? "resume shows" : "resumes show"} enough of the must-haves, so the list stops there.`;
  return LANE_HELP.call;
}

export function initials(name: string): string {
  const words = name.split(/\s+/);
  return (words[0]![0]! + (words.length > 1 ? words.at(-1)![0]! : "")).toUpperCase();
}

"use client";
import { useMemo } from "react";
import { BarChart3, ShieldCheck, Unlock as UnlockIcon } from "lucide-react";
import { summarise, type Coverage } from "@/lib/insights";
import type { Candidate, Role } from "@/lib/types";
import { LaneBar, LaneLegend, Stat, Tip } from "./charts";

type Props = { role: Role; candidates: Candidate[]; onOpenCalls: () => void; onOpenBrief: () => void };

export function InsightsView({ role, candidates, onOpenCalls, onOpenBrief }: Props) {
  const data = useMemo(() => summarise(candidates, role.requirements, role.slots), [candidates, role.requirements, role.slots]);
  const musts = role.requirements.filter((item) => item.kind === "must").length;
  const unread = candidates.length - data.screened;

  if (data.screened === 0) {
    return (
      <main className="blank">
        <BarChart3 />
        <h1>Nothing to measure yet</h1>
        <p>Add some resumes, and this page shows where everyone landed, what the pool is missing, and which must-have costs you the most people.</p>
        <button type="button" className="primary" onClick={onOpenCalls}>Go to the call list</button>
      </main>
    );
  }

  return (
    <main className="insights">
      <header className="stage-head">
        <div><p className="eyebrow">{role.title}</p><h1>Insights</h1></div>
        {unread > 0 && <p className="soft">{unread} more {unread === 1 ? "resume is" : "resumes are"} still being read.</p>}
      </header>

      <section className="card hero-stat">
        <div>
          <strong>{data.ready}</strong>
          <p>of {data.screened} people are ready to call</p>
        </div>
        <div className="hero-bar">
          <LaneBar lanes={data.lanes} size="tall" />
          <LaneLegend />
        </div>
      </section>

      <div className="stats">
        <Stat label="Must-haves shown, on average" value={`${data.averageMustHaves.toFixed(1)} of ${musts}`} />
        <Stat label="One question away" value={data.lanes.ask} note="Resume leaves something out" />
        <Stat label="Applied through your post" value={data.applied} note={`${data.screened - data.applied} uploaded by you`} />
        <Stat label="Your own decisions" value={data.overruled} note="Where you overruled the list" />
      </div>

      <div className="insight-grid">
        <CoverageChart coverage={data.coverage} total={data.screened} />

        <section className="card">
          <h2><UnlockIcon /> What's shrinking your list</h2>
          {data.unlocks.length === 0 ? (
            <p className="soft">No single must-have is holding people back. Relaxing any one of them wouldn't make anyone else ready to call.</p>
          ) : (
            <>
              <p className="soft">How many more people would be ready to call if this were only nice to have.</p>
              <ul className="unlocks">
                {data.unlocks.map(({ requirement, more }) => (
                  <li key={requirement.id}>
                    <span>{requirement.label}</span>
                    <span className="bar-row">
                      <Tip className="bar fill-call" style={{ width: `${(more / data.unlocks[0]!.more) * 82}%` }} note={`${requirement.label}: ${more} more ready to call`} />
                      <b>+{more}</b>
                    </span>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={onOpenBrief}>Edit the brief</button>
            </>
          )}
        </section>

        <StrengthChart bands={data.strength} />

        <section className="card">
          <h2><ShieldCheck /> Checks on the AI</h2>
          <dl className="checks">
            <div><dt>Quotes checked against the resumes</dt><dd>{data.quotesChecked}</dd></div>
            <div><dt>Quotes thrown out because they weren't there</dt><dd>{data.quotesRejected}</dd></div>
            <div><dt>Resumes that tried to instruct the AI</dt><dd>{data.steering}</dd></div>
          </dl>
        </section>
      </div>

      <details className="card">
        <summary>See the numbers as a table</summary>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Requirement</th><th>Shown</th><th>Partly</th><th>Not mentioned</th><th>Conflicts</th></tr></thead>
            <tbody>
              {data.coverage.map((row) => (
                <tr key={row.requirement.id}><th>{row.requirement.label}</th><td>{row.shown}</td><td>{row.partly}</td><td>{row.silent}</td><td>{row.conflicts}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </main>
  );
}

const PARTS = [["shown", "Shown", "met"], ["partly", "Partly shown", "partial"], ["conflicts", "Conflicts", "contradicted"], ["silent", "Not mentioned", "not_stated"]] as const;

function CoverageChart({ coverage, total }: { coverage: Coverage[]; total: number }) {
  return (
    <section className="card wide">
      <h2>What this pool can do</h2>
      <p className="soft">How many of the {total} resumes show each thing in your brief.</p>
      <ul className="legend">{PARTS.map(([key, label, verdict]) => <li key={key}><i className={`fill-${verdict}`} /> {label}</li>)}</ul>
      <ul className="coverage">
        {coverage.map((row) => (
          <li key={row.requirement.id}>
            <span>{row.requirement.label}{row.requirement.kind === "nice" && <small>Nice to have</small>}</span>
            <span className="coverage-bar">
              {PARTS.filter(([key]) => row[key] > 0).map(([key, label, verdict]) => (
                <Tip key={key} className={`fill-${verdict}`} style={{ flexGrow: row[key] }} note={`${label}: ${row[key]} of ${total}`} />
              ))}
            </span>
            <b>{row.shown}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StrengthChart({ bands }: { bands: { from: number; to: number; people: string[] }[] }) {
  const tallest = Math.max(...bands.map((band) => band.people.length));
  return (
    <section className="card wide">
      <h2>How strong the pool is</h2>
      <p className="soft">Resumes by how much of the brief they show, with your weights applied.</p>
      <div className="columns">
        {bands.map((band) => (
          <div key={band.from}>
            <span className="column-plot">
              <b>{band.people.length || ""}</b>
              {band.people.length > 0 && (
                <Tip className="column fill-call" style={{ height: `${(band.people.length / tallest) * 100}%` }} note={band.people.join(", ")} />
              )}
            </span>
            <span>{band.from}–{band.to}%</span>
          </div>
        ))}
      </div>
    </section>
  );
}

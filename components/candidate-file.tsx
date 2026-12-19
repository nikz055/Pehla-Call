"use client";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { FileText, LoaderCircle, Mail, Phone, PhoneCall, Send, ShieldAlert, Sparkles, ThumbsDown, Trash2, Undo2, X } from "lucide-react";
import { locateQuote } from "@/lib/quotes";
import { findingFor, isSilent, LANE_NAME, type Ranked } from "@/lib/ranking";
import type { CallBrief, Candidate, Decision, Requirement } from "@/lib/types";
import { api, messageOf } from "./api";
import { initials } from "./call-list";
import { CopyButton } from "./copy-button";
import { VerdictIcon, VerdictPill } from "./verdict";

type Props = {
  entry: Ranked;
  requirements: Requirement[];
  onRefresh: () => Promise<void>;
  onAnswered: (candidateId: string) => void;
  onClose: () => void;
};

type Tab = "evidence" | "resume" | "prepare";
const TABS: [Tab, string][] = [["evidence", "Evidence"], ["resume", "Resume"], ["prepare", "Prepare the call"]];

export function CandidateFile({ entry, requirements, onRefresh, onAnswered, onClose }: Props) {
  const { candidate, lane } = entry;
  const [tab, setTab] = useState<Tab>("evidence");
  const [error, setError] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const resume = useRef<HTMLDivElement>(null);

  async function act(request: () => Promise<unknown>): Promise<boolean> {
    setError("");
    try {
      await request();
      await onRefresh();
      return true;
    } catch (problem) {
      setError(messageOf(problem));
      return false;
    }
  }

  function showQuote(requirementId: string) {
    setFocusId(requirementId);
    setTab("resume");
    requestAnimationFrame(() => {
      resume.current?.querySelector(`[data-for~="${requirementId}"]`)?.scrollIntoView({ block: "center" });
    });
  }

  async function saveAnswer(requirementId: string, answer: string) {
    const saved = await act(() => api(`/api/candidates/${candidate.id}/answer`, { json: { requirementId, answer } }));
    if (saved) onAnswered(candidate.id);
  }

  return (
    <article className="file">
      <header>
        <div className="file-top">
          <span className={`avatar big tone-${lane}`}>{initials(candidate.name)}</span>
          <div>
            <h2>{candidate.name}</h2>
            <span className={`pill tone-${lane}`}>{LANE_NAME[lane]}</span>
          </div>
          <button type="button" className="icon file-close" aria-label="Close" onClick={onClose}><X /></button>
        </div>
        {candidate.headline && <p className="headline">{candidate.headline}</p>}
        <p className="contact">
          {candidate.contact.email && <a href={`mailto:${candidate.contact.email}`}><Mail /> {candidate.contact.email}</a>}
          {candidate.contact.phone && <a href={`tel:${candidate.contact.phone.replace(/[^\d+]/g, "")}`}><Phone /> {candidate.contact.phone}</a>}
          <span><FileText /> {candidate.source === "applied" ? "Applied through your job post" : candidate.fileName}</span>
        </p>
        <DecisionControl
          entry={entry}
          onDecide={(decision) => act(() => api(`/api/candidates/${candidate.id}`, { method: "PATCH", json: { decision } }))}
        />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="tabs" role="tablist" aria-label={candidate.name}>
          {TABS.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
      </header>

      {tab === "evidence" && (
        <div className="file-body" role="tabpanel">
          {candidate.aiInstructions.length > 0 && (
            <section className="warning">
              <h3><ShieldAlert /> This resume contains text written to the AI</h3>
              <p>It was removed before reading, so it had no effect. You may want to ask about it.</p>
              <blockquote>{candidate.aiInstructions.join(" ")}</blockquote>
            </section>
          )}
          {entry.toAsk.length > 0 && !candidate.decision && (
            <section className="ask-box">
              <h3>Ask {candidate.name.split(" ")[0]}</h3>
              {entry.toAsk.map((requirement) => (
                <AnswerForm key={requirement.id} requirement={requirement} onAnswer={(answer) => saveAnswer(requirement.id, answer)} />
              ))}
            </section>
          )}
          <ul className="evidence">
            {requirements.map((requirement) => {
              const finding = findingFor(candidate, requirement.id);
              const verdict = finding?.verdict ?? "not_stated";
              return (
                <li key={requirement.id}>
                  <VerdictIcon verdict={verdict} />
                  <div>
                    <p className="evidence-head"><strong>{requirement.label}</strong> <VerdictPill verdict={verdict} /></p>
                    {verdict === "unverified"
                      ? <p className="soft">The AI gave a quote that isn't in this resume, so it was thrown out and doesn't count.</p>
                      : finding?.quote && <button type="button" className="quote" title="Show it in the resume" onClick={() => showQuote(requirement.id)}><mark>{finding.quote}</mark></button>}
                    {finding?.note && verdict !== "unverified" && <p className="soft">{finding.note}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {tab === "resume" && (
        <div className="file-body" role="tabpanel" ref={resume}>
          <ResumeText candidate={candidate} focusId={focusId} />
          <button type="button" className="quiet danger" onClick={() => {
            if (window.confirm(`Delete ${candidate.name}'s resume? This can't be undone.`)) {
              void act(() => api(`/api/candidates/${candidate.id}`, { method: "DELETE" }));
            }
          }}><Trash2 /> Delete this resume</button>
        </div>
      )}

      {tab === "prepare" && <div className="file-body" role="tabpanel"><CallPrep candidate={candidate} onSaved={onRefresh} /></div>}
    </article>
  );
}

function DecisionControl({ entry, onDecide }: { entry: Ranked; onDecide: (decision: Omit<Decision, "at"> | null) => void }) {
  const [asking, setAsking] = useState<Decision["action"] | null>(null);
  if (entry.candidate.decision) {
    return (
      <div className="decision"><p>{entry.reason}</p><button type="button" onClick={() => onDecide(null)}><Undo2 /> Undo</button></div>
    );
  }
  if (!asking) {
    return (
      <div className="decision">
        <p>{entry.reason}</p>
        {entry.lane !== "call" && <button type="button" onClick={() => setAsking("call")}><PhoneCall /> Move to calls</button>}
        {entry.lane !== "pass" && <button type="button" onClick={() => setAsking("pass")}><ThumbsDown /> Pass</button>}
      </div>
    );
  }
  return (
    <form className="decision" onSubmit={(event) => {
      event.preventDefault();
      onDecide({ action: asking, reason: String(new FormData(event.currentTarget).get("reason") ?? "") });
    }}>
      <input name="reason" autoFocus maxLength={200} aria-label="Reason" placeholder={asking === "call" ? "Why call them? (optional)" : "Why pass? (optional)"} />
      <button className="primary">{asking === "call" ? "Move to calls" : "Pass"}</button>
      <button type="button" className="quiet" onClick={() => setAsking(null)}>Cancel</button>
    </form>
  );
}

function AnswerForm({ requirement, onAnswer }: { requirement: Requirement; onAnswer: (answer: string) => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const question = requirement.question || `Can you tell us about this: ${requirement.label}?`;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answer = String(new FormData(event.currentTarget).get("answer"));
    setSaving(true);
    await onAnswer(answer);
    setSaving(false);
  }
  return (
    <form className="answer" onSubmit={submit}>
      <p>{question}</p>
      <div className="row">
        <input name="answer" required minLength={2} maxLength={600} aria-label={`Their answer about ${requirement.label}`} placeholder="Type what they told you" />
        <button className="primary" disabled={saving}>{saving ? <LoaderCircle className="spin" /> : <Send />} {saving ? "Reading…" : "Add their answer"}</button>
        <CopyButton text={question} label="Copy question" />
      </div>
    </form>
  );
}

function CallPrep({ candidate, onSaved }: { candidate: Candidate; onSaved: () => Promise<void> }) {
  const [brief, setBrief] = useState<CallBrief | null>(candidate.callBrief);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function prepare() {
    setBusy(true);
    setError("");
    try {
      setBrief((await api<{ callBrief: CallBrief }>(`/api/candidates/${candidate.id}/brief`, { method: "POST" })).callBrief);
      // The notes are saved, so the list needs to know they exist for when this panel reopens.
      await onSaved();
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  if (!brief) {
    return (
      <section className="prep-empty">
        <PhoneCall />
        <h3>Go in prepared</h3>
        <p className="soft">Four questions based on this resume, what a good answer sounds like, and an invitation to send.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="primary" disabled={busy} onClick={prepare}>{busy ? <LoaderCircle className="spin" /> : <Sparkles />} {busy ? "Writing…" : "Write the call notes"}</button>
      </section>
    );
  }
  const mail = `mailto:${candidate.contact.email ?? ""}?subject=${encodeURIComponent(brief.emailSubject)}&body=${encodeURIComponent(brief.emailBody)}`;
  return (
    <section className="prep">
      <h3>Open with</h3>
      <p className="opener">{brief.opener}</p>
      <h3>Then ask</h3>
      <ol>
        {brief.questions.map((item, index) => (
          <li key={index}><strong>{item.question}</strong><span className="soft">{item.listenFor}</span></li>
        ))}
      </ol>
      <h3>Invitation</h3>
      <div className="email"><strong>{brief.emailSubject}</strong><p>{brief.emailBody}</p></div>
      <div className="row">
        <a className="button primary" href={mail}><Mail /> Open in your email</a>
        <CopyButton text={`${brief.emailSubject}\n\n${brief.emailBody}`} label="Copy invitation" />
      </div>
    </section>
  );
}

/** The resume as written, with every accepted quote highlighted in place. */
function ResumeText({ candidate, focusId }: { candidate: Candidate; focusId: string | null }) {
  const pieces = useMemo(() => {
    const { text } = candidate;
    const spans = candidate.findings
      .filter((finding) => finding.quote && !isSilent(finding.verdict))
      .flatMap((finding) => locateQuote(text, finding.quote).map((span) => ({ ...span, id: finding.requirementId })));
    const edges = [...new Set([0, text.length, ...spans.flatMap((span) => [span.start, span.end])])].sort((a, b) => a - b);
    return edges.slice(0, -1).map((start, index) => ({
      text: text.slice(start, edges[index + 1]),
      ids: spans.filter((span) => span.start <= start && span.end > start).map((span) => span.id),
    }));
  }, [candidate]);

  return (
    <div className="paper">
      {pieces.map((piece, index): ReactNode =>
        piece.ids.length === 0 ? piece.text : (
          <mark key={index} data-for={piece.ids.join(" ")} className={focusId && piece.ids.includes(focusId) ? "focus" : ""}>{piece.text}</mark>
        ),
      )}
    </div>
  );
}

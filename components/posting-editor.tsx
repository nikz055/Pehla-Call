"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CircleAlert, Globe, LoaderCircle, Megaphone, RefreshCw, Sparkles } from "lucide-react";
import { pickPlatforms, type PlatformPick } from "@/lib/platforms";
import { postingText, SECTIONS } from "@/lib/posting";
import { silenceCounts } from "@/lib/ranking";
import type { Candidate, Posting, Role } from "@/lib/types";
import { api, messageOf } from "./api";
import { CopyButton } from "./copy-button";

type Props = { role: Role; candidates: Candidate[]; onChange: (role: Role) => void };

export function PostingEditor({ role, candidates, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  async function send(method: "POST" | "PATCH", json?: unknown) {
    setError("");
    try {
      onChange((await api<{ role: Role }>(`/api/roles/${role.id}/posting`, { method, json })).role);
    } catch (problem) {
      setError(messageOf(problem));
    }
  }

  async function write() {
    setBusy(true);
    await send("POST");
    setBusy(false);
  }

  const { posting } = role;
  if (!posting) {
    return (
      <main className="blank">
        <Megaphone />
        <h1>Write the job post</h1>
        <p>It uses your job description and the same brief you screen with, so people apply knowing what you'll check. You also get a version for each platform and where to post first.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="primary" disabled={busy} onClick={write}>{busy ? <LoaderCircle className="spin" /> : <Sparkles />} {busy ? "Writing…" : "Write the job post"}</button>
      </main>
    );
  }

  const link = `${origin}/jobs/${role.id}`;
  const save = (change: Partial<Posting>) => void send("PATCH", { posting: change });
  return (
    <main className="post">
      <header className="stage-head">
        <div><p className="eyebrow">{role.title}</p><h1>Job post</h1></div>
        <button type="button" disabled={busy} onClick={() => window.confirm("Write it again? Your edits to this post will be replaced.") && write()}>
          <RefreshCw className={busy ? "spin" : ""} /> {busy ? "Writing…" : "Write it again"}
        </button>
      </header>
      <div className="post-main">
        {/* The key puts fresh text in the fields after a rewrite. */}
        <PostFields key={posting.headline + posting.intro} posting={posting} onSave={save} />
        <Questions role={role} posting={posting} candidates={candidates} onSave={save} />
      </div>
      <aside className="post-side">
        {error && <p className="error" role="alert">{error}</p>}
        <section className={`card publish${role.publishedAt ? " live" : ""}`}>
          <h2><Globe /> {role.publishedAt ? "Your post is live" : "Ready to publish"}</h2>
          {role.publishedAt ? (
            <>
              <p>People can apply here. Their resumes join your call list by themselves.</p>
              <p><a href={link} target="_blank" rel="noreferrer">View the page <ArrowUpRight /></a></p>
              <div className="row">
                <CopyButton text={link} label="Copy link" className="primary" />
                <button type="button" onClick={() => send("PATCH", { published: false })}>Close applications</button>
              </div>
            </>
          ) : (
            <>
              <p>Publishing creates a public page with an application form. It isn't sent to any job site.</p>
              <button type="button" className="primary" onClick={() => send("PATCH", { published: true })}>Publish the page</button>
            </>
          )}
        </section>
        <Improve posting={posting} />
        <Platforms posting={posting} link={link} live={role.publishedAt !== null} />
      </aside>
    </main>
  );
}

function PostFields({ posting, onSave }: { posting: Posting; onSave: (change: Partial<Posting>) => void }) {
  const toLines = (value: string) => value.split("\n").map((line) => line.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
  return (
    <section className="card post-fields">
      <label className="sr-only" htmlFor="headline">Headline</label>
      <input id="headline" className="inline title" defaultValue={posting.headline} maxLength={160}
        onBlur={(event) => event.target.value !== posting.headline && onSave({ headline: event.target.value })} />
      <label className="sr-only" htmlFor="intro">Introduction</label>
      <textarea id="intro" className="inline lede" rows={2} defaultValue={posting.intro} maxLength={1500}
        onBlur={(event) => event.target.value !== posting.intro && onSave({ intro: event.target.value })} />
      {SECTIONS.map(([key, title]) => (
        <label key={key}>{title}
          <textarea className="inline" rows={1} defaultValue={posting[key].join("\n")} placeholder="One point per line. Left out if empty."
            onBlur={(event) => {
              const lines = toLines(event.target.value);
              if (lines.join("\n") !== posting[key].join("\n")) onSave({ [key]: lines });
            }} />
        </label>
      ))}
      <p className="soft">Click anything to edit it. Changes save when you leave a field.</p>
    </section>
  );
}

function Questions({ role, posting, candidates, onSave }: { role: Role; posting: Posting; candidates: Candidate[]; onSave: (change: Partial<Posting>) => void }) {
  const silence = useMemo(() => silenceCounts(candidates, role.requirements), [candidates, role.requirements]);
  const screened = candidates.filter((candidate) => candidate.state === "screened").length;
  const askable = role.requirements.filter((requirement) => requirement.question);
  return (
    <section className="card">
      <h2>Questions on the application form</h2>
      <p className="soft">
        {screened > 0
          ? "Chosen from the must-haves that resumes in this batch leave out most often, so you won't have to chase the answers."
          : "Chosen from your heaviest must-haves. Once you've screened some resumes, the counts will show what people leave out."}
      </p>
      <ul className="questions">
        {askable.map((requirement) => {
          const chosen = posting.askIds.includes(requirement.id);
          return (
            <li key={requirement.id}>
              <label>
                <input type="checkbox" checked={chosen} disabled={!chosen && posting.askIds.length >= 5}
                  onChange={() => onSave({ askIds: chosen ? posting.askIds.filter((id) => id !== requirement.id) : [...posting.askIds, requirement.id] })} />
                <span>{requirement.question}</span>
              </label>
              {screened > 0 && <span className="pill tone-pass">{silence.get(requirement.id)} of {screened} don't say</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Improve({ posting }: { posting: Posting }) {
  return (
    <section className="card">
      <h2><CircleAlert /> Before you post</h2>
      {posting.missing.length > 0 && (
        <><p>The description doesn't say, and applicants will look for it:</p><ul className="chips">{posting.missing.map((item) => <li key={item} className="pill tone-ask">{item}</li>)}</ul></>
      )}
      {posting.wording.map((item) => (
        <p key={item.phrase}>“{item.phrase}” {item.why} <strong>Try: {item.suggestion}</strong></p>
      ))}
      {posting.missing.length + posting.wording.length === 0 && <p>Nothing stands out as missing or off-putting.</p>}
    </section>
  );
}

const ADVICE = { start: "Post here first", add: "Then consider", skip: "Skip for this role" } as const;

function Platforms({ posting, link, live }: { posting: Posting; link: string; live: boolean }) {
  const picks = useMemo(() => pickPlatforms(posting.facets), [posting.facets]);
  const withLink = (text: string) => text.replaceAll("{link}", link);
  const versionFor = (pick: PlatformPick) => (pick.id === "linkedin" ? withLink(posting.linkedin) : postingText(posting, link));
  return (
    <section className="card platforms">
      <h2>Where to post</h2>
      {!live && <p className="soft">Publish the page first. The versions below link to it.</p>}
      {(["start", "add", "skip"] as const).map((advice) => {
        const group = picks.filter((pick) => pick.advice === advice);
        if (group.length === 0) return null;
        return (
          <div key={advice}>
            <h3>{ADVICE[advice]}</h3>
            <ul>
              {group.map((pick) => (
                <li key={pick.id}>
                  <strong>{pick.name}</strong>
                  <p>{pick.why}</p>
                  {advice !== "skip" && (
                    <>
                      <p className="soft">{pick.terms}</p>
                      <div className="row">
                        <CopyButton text={versionFor(pick)} label="Copy post" className="" />
                        <a href={pick.url} target="_blank" rel="noreferrer">Open site <ArrowUpRight /></a>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <h3>Ask people you know</h3>
      <div className="email"><p>{withLink(posting.message)}</p></div>
      <CopyButton text={withLink(posting.message)} label="Copy the message" className="" />
      <p className="soft">Free limits checked on 19 December 2026. They change often.</p>
    </section>
  );
}

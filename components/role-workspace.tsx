"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { LANE_NAME, rankCandidates, type Ranked } from "@/lib/ranking";
import type { Candidate, Requirement, Role } from "@/lib/types";
import { api, ApiError, messageOf } from "./api";
import { BriefEditor } from "./brief-editor";
import { CallList } from "./call-list";
import { InsightsView } from "./insights-view";
import { PostingEditor } from "./posting-editor";
import { Sidebar, type RoleLink } from "./sidebar";

export type View = "brief" | "calls" | "insights" | "post";
type Snapshot = { role: Role; candidates: Candidate[] };

const SAVE_DELAY_MS = 500;
const WAIT_FOR_OTHER_TAB_MS = 5000;

export function RoleWorkspace(initial: Snapshot & { start: View; roles: RoleLink[] }) {
  const router = useRouter();
  const [view, setView] = useState(initial.start);
  const [role, setRole] = useState(initial.role);
  const [candidates, setCandidates] = useState(initial.candidates);
  const [error, setError] = useState("");
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const refresh = useCallback(async () => {
    setCandidates((await api<Snapshot>(`/api/roles/${initial.role.id}`)).candidates);
  }, [initial.role.id]);

  const reading = useReader(role.id, candidates, setCandidates);
  const ranked = useMemo(
    () => rankCandidates(candidates, role.requirements, role.slots),
    [candidates, role.requirements, role.slots],
  );

  const { toast, watch } = useMoveToast(ranked);

  function show(next: View) {
    setView(next);
    window.history.replaceState(null, "", `?view=${next}`);
  }

  async function saveBrief(change: Partial<Pick<Role, "title" | "company" | "requirements" | "slots">>) {
    clearTimeout(saveTimer.current);
    const saved = await api<Snapshot>(`/api/roles/${role.id}`, { method: "PATCH", json: change });
    setRole(saved.role);
    setCandidates(saved.candidates);
  }

  /** Reorders at once on screen, then saves. Nothing here needs the AI. */
  function adjust(change: { requirements?: Requirement[]; slots?: number }) {
    const next = { ...role, ...change };
    animate(() => setRole(next));
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api(`/api/roles/${role.id}`, { method: "PATCH", json: { requirements: next.requirements, slots: next.slots } })
        .catch((problem) => setError(messageOf(problem)));
    }, SAVE_DELAY_MS);
  }

  async function removeRole() {
    if (!window.confirm(`Delete "${role.title}" and its ${candidates.length} resumes? This can't be undone.`)) return;
    try {
      await api(`/api/roles/${role.id}`, { method: "DELETE" });
      router.push("/");
      router.refresh();
    } catch (problem) {
      setError(messageOf(problem));
    }
  }

  const roles = initial.roles.map((entry) => (entry.id === role.id ? { ...entry, title: role.title } : entry));
  return (
    <div className="app">
      <Sidebar
        roles={roles} openId={role.id} view={view} onShow={show}
        counts={{ calls: candidates.length ? String(candidates.length) : "", post: role.publishedAt ? "Live" : "" }}
      />
      <div className="stage">
        {error && <p className="error banner" role="alert">{error}</p>}
        {view === "brief" && (
          <BriefEditor role={role} resumes={candidates.length} onSave={saveBrief} onDone={() => show("calls")} onDelete={removeRole} />
        )}
        {view === "calls" && (
          <CallList role={role} candidates={candidates} ranked={ranked} reading={reading} onAdjust={adjust} onRefresh={refresh} onAnswered={watch} />
        )}
        {view === "insights" && (
          <InsightsView role={role} candidates={candidates} onOpenCalls={() => show("calls")} onOpenBrief={() => show("brief")} />
        )}
        {view === "post" && <PostingEditor role={role} candidates={candidates} onChange={setRole} />}
      </div>
      <p className={`toast${toast ? " show" : ""}`} role="status">{toast}</p>
    </div>
  );
}

const TOAST_MS = 5000;

/** Says where someone landed once their answer has been read. */
function useMoveToast(ranked: Ranked[]) {
  const [toast, setToast] = useState("");
  const [watched, setWatched] = useState<string | null>(null);
  const entry = ranked.find(({ candidate }) => candidate.id === watched);

  useEffect(() => {
    if (!entry) return;
    setToast(`${entry.candidate.name} is now in ${LANE_NAME[entry.lane]}`);
    setWatched(null);
  }, [entry]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return { toast, watch: setWatched };
}

export type Reading = { status: "working" | "pausing" | "stopped"; error: string; retry: () => void };

const PAUSE_MS = 20_000;
const MAX_PAUSES = 6;

/**
 * Keeps asking the server to read the next few resumes until none are waiting.
 * Free AI tiers limit calls per minute, so a busy reply means wait, not fail.
 */
function useReader(roleId: string, candidates: Candidate[], setCandidates: (next: Candidate[]) => void): Reading {
  const [problem, setProblem] = useState<{ error: string; canWait: boolean } | null>(null);
  const [pauses, setPauses] = useState(0);
  const busy = useRef(false);
  const retryFailed = useRef(false);
  const waiting = candidates.some((candidate) => candidate.state === "waiting");
  const elsewhere = candidates.some((candidate) => candidate.state === "reading");
  const status = !problem ? "working" : problem.canWait && pauses <= MAX_PAUSES ? "pausing" : "stopped";

  useEffect(() => {
    if (busy.current || status === "stopped" || !(waiting || elsewhere || retryFailed.current)) return;
    const delay = status === "pausing" ? PAUSE_MS : waiting || retryFailed.current ? 0 : WAIT_FOR_OTHER_TAB_MS;
    const timer = setTimeout(async () => {
      busy.current = true;
      const retry = retryFailed.current;
      retryFailed.current = false;
      try {
        const reply = await api<{ candidates: Candidate[] }>(`/api/roles/${roleId}/screen`, { json: { retry } });
        busy.current = false;
        setProblem(null);
        setPauses(0);
        setCandidates(reply.candidates);
      } catch (error) {
        busy.current = false;
        setPauses((count) => count + 1);
        setProblem({ error: messageOf(error), canWait: error instanceof ApiError && error.status === 503 });
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [roleId, candidates, waiting, elsewhere, status, pauses, setCandidates]);

  return {
    status,
    error: problem?.error ?? "",
    retry: () => {
      retryFailed.current = true;
      setPauses(0);
      setProblem(null);
      setCandidates([...candidates]);
    },
  };
}

/** Slides rows to their new places, in browsers that can and for people who want motion. */
function animate(update: () => void) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !document.startViewTransition) update();
  else document.startViewTransition(() => flushSync(update));
}

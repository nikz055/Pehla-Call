"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { FileCheck2, FileUp, LoaderCircle, Sparkles } from "lucide-react";
import { ACCEPTED_FILES, MAX_FILE_BYTES, TOO_BIG } from "@/lib/files";
import { api, messageOf } from "./api";

export function NewRole() {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const [jd, setJd] = useState("");
  const [source, setSource] = useState("");
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState<"file" | "draft" | null>(null);
  const [error, setError] = useState("");

  /** Fills the box instead of going straight on, so a badly read file gets noticed. */
  async function readFile(file: File | undefined) {
    if (!file || busy) return;
    if (jd.trim() && !window.confirm(`Replace the text in the box with ${file.name}?`)) return;
    setBusy("file");
    setError("");
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error(TOO_BIG);
      const form = new FormData();
      form.set("file", file);
      setJd((await api<{ text: string }>("/api/read-file", { form })).text);
      setSource(file.name);
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(null);
  }

  function drop(event: DragEvent) {
    setOver(false);
    if (event.dataTransfer.files.length === 0) return;
    event.preventDefault();
    void readFile(event.dataTransfer.files[0]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy("draft");
    setError("");
    try {
      const { id } = await api<{ id: string }>("/api/roles", { json: { jd } });
      router.push(`/roles/${id}`);
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(null);
    }
  }

  return (
    <form
      onSubmit={submit} className={`card new-role${over ? " over" : ""}`}
      onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
    >
      <div className="new-role-head">
        <div>
          <h2><label htmlFor="jd">Who are you hiring?</label></h2>
          <p className="soft">Upload the job description, or paste it. Rough notes work too.</p>
        </div>
        <button type="button" disabled={busy !== null} onClick={() => picker.current?.click()}>
          {busy === "file" ? <LoaderCircle className="spin" /> : <FileUp />}
          {busy === "file" ? "Reading the file…" : "Upload PDF or Word"}
        </button>
        <input
          ref={picker} type="file" accept={ACCEPTED_FILES} className="sr-only" tabIndex={-1} aria-label="Job description file"
          onChange={(event) => { void readFile(event.target.files?.[0]); event.target.value = ""; }}
        />
      </div>
      <textarea id="jd" required minLength={80} rows={7} value={jd} placeholder="We're looking for…" onChange={(event) => setJd(event.target.value)} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="new-role-foot">
        {source && jd
          ? <p className="file-chip" role="status"><FileCheck2 /> {source}. Check the text, then continue.</p>
          : <p className="soft">PDF, Word or text, up to 4 MB</p>}
        <button className="primary" disabled={busy !== null}>
          {busy === "draft" ? <LoaderCircle className="spin" /> : <Sparkles />}
          {busy === "draft" ? "Reading the description…" : "Draft the brief"}
        </button>
      </div>
    </form>
  );
}

"use client";
import { useRef, useState, type DragEvent } from "react";
import { FileStack, LoaderCircle, Upload as UploadIcon } from "lucide-react";
import { ACCEPTED_FILES, MAX_FILE_BYTES, TOO_BIG } from "@/lib/files";
import { SAMPLE_FILES } from "@/samples/files";
import { api, messageOf } from "./api";

const AT_ONCE = 3;
export type Problem = { file: string; message: string };

type Props = { roleId: string; empty: boolean; onAdded: () => Promise<void>; onProblems: (problems: Problem[]) => void };

/** Problems go to the parent, because this box is replaced once the first resumes arrive. */
export function Upload({ roleId, empty, onAdded, onProblems }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [over, setOver] = useState(false);

  async function add(files: File[]) {
    if (files.length === 0 || progress) return;
    onProblems([]);
    setProgress({ done: 0, total: files.length });
    const queue = [...files];
    const found: Problem[] = [];
    const worker = async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        const form = new FormData();
        form.set("file", file);
        try {
          if (file.size > MAX_FILE_BYTES) throw new Error(TOO_BIG);
          const { duplicateOf } = await api<{ duplicateOf: string | null }>(`/api/roles/${roleId}/candidates`, { form });
          if (duplicateOf) found.push({ file: file.name, message: `Same resume as ${duplicateOf}. Kept one.` });
        } catch (problem) {
          found.push({ file: file.name, message: messageOf(problem) });
        }
        setProgress((now) => now && { ...now, done: now.done + 1 });
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    setProgress(null);
    await onAdded().catch((problem) => found.push({ file: "The list", message: messageOf(problem) }));
    onProblems(found);
  }

  async function addSamples() {
    try {
      await add(await Promise.all(SAMPLE_FILES.map(async (name) => {
        const response = await fetch(`/samples/${encodeURIComponent(name)}`);
        if (!response.ok) throw new Error("The sample resumes didn't load. Try again.");
        return new File([await response.blob()], name);
      })));
    } catch (problem) {
      onProblems([{ file: "Samples", message: messageOf(problem) }]);
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    void add([...event.dataTransfer.files]);
  }

  const chooser = (
    <>
      <input
        ref={picker} type="file" multiple accept={ACCEPTED_FILES} className="sr-only" tabIndex={-1} aria-label="Resume files"
        onChange={(event) => { void add([...(event.target.files ?? [])]); event.target.value = ""; }}
      />
      <button type="button" className="primary" disabled={progress !== null} onClick={() => picker.current?.click()}>
        {progress ? <LoaderCircle className="spin" /> : <UploadIcon />}
        {progress ? `Adding ${progress.done} of ${progress.total}` : empty ? "Choose files" : "Add resumes"}
      </button>
    </>
  );
  if (!empty) return chooser;
  return (
    <div
      className={`dropzone${over ? " over" : ""}`}
      onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
    >
      <span className="dropzone-icon"><FileStack /></span>
      <h2>Drop the whole pile here</h2>
      <p>PDF, Word or text, up to 4 MB each. Names, contact details and personal details are hidden from the AI.</p>
      {chooser}
      <button type="button" className="quiet" disabled={progress !== null} onClick={addSamples}>Or use {SAMPLE_FILES.length} fictional resumes for a software role</button>
    </div>
  );
}

"use client";
import { useState, type FormEvent } from "react";
import { ACCEPTED_FILES, MAX_FILE_BYTES, TOO_BIG } from "@/lib/files";
import { api, messageOf } from "./api";

type Props = { roleId: string; company: string; questions: { id: string; question: string }[] };

export function ApplyForm({ roleId, company, questions }: Props) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (file instanceof File && file.size > MAX_FILE_BYTES) return setError(TOO_BIG);
    setStatus("sending");
    setError("");
    try {
      await api(`/api/jobs/${roleId}`, { form });
      setStatus("sent");
    } catch (problem) {
      setError(messageOf(problem));
      setStatus("idle");
    }
  }

  if (status === "sent") {
    return <section className="card apply" role="status"><h2>Application sent</h2><p>{company || "The hiring team"} has your resume and answers.</p></section>;
  }
  return (
    <form className="card apply" onSubmit={submit}>
      <h2>Apply</h2>
      <label>Your name<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Resume, as a PDF or Word file up to 4 MB<input name="file" type="file" required accept={ACCEPTED_FILES} /></label>
      {questions.map(({ id, question }) => (
        <label key={id}>{question}<textarea name={`answer-${id}`} rows={2} maxLength={600} /></label>
      ))}
      <p className="soft">AI helps read applications by finding evidence for the points above. Your name, contact details and personal details such as date of birth are hidden from it. A person decides who to call.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Send application"}</button>
    </form>
  );
}

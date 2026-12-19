"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "./api";

export function OpenSample() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>("/api/sample", { method: "POST" });
      router.push(`/roles/${id}?view=calls`);
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="on-dark" disabled={busy} onClick={open}>{busy ? "Opening…" : "See it with 14 sample resumes"}</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ text, label, className = "quiet" }: { text: string; label: string; className?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "blocked">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("blocked");
    }
    setTimeout(() => setStatus("idle"), 2000);
  }
  return (
    <button type="button" className={className} onClick={copy} aria-live="polite">
      {status === "copied" ? <Check /> : <Copy />}
      {status === "copied" ? "Copied" : status === "blocked" ? "Couldn't copy" : label}
    </button>
  );
}

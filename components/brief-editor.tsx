"use client";
import { useState } from "react";
import { ArrowDownUp, ArrowRight, MessageCircleQuestion, Plus, Trash2 } from "lucide-react";
import type { Requirement, Role } from "@/lib/types";
import { messageOf } from "./api";
import { WeightPicker } from "./weight-picker";

type Props = {
  role: Role;
  resumes: number;
  onSave: (change: Pick<Role, "title" | "company" | "requirements">) => Promise<void>;
  onDone: () => void;
  onDelete: () => void;
};

const MAX_REQUIREMENTS = 15;

export function BriefEditor({ role, resumes, onSave, onDone, onDelete }: Props) {
  const [title, setTitle] = useState(role.title);
  const [company, setCompany] = useState(role.company);
  const [requirements, setRequirements] = useState(role.requirements);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const edit = (id: string, change: Partial<Requirement>) =>
    setRequirements((list) => list.map((item) => (item.id === id ? { ...item, ...change } : item)));
  const add = (kind: Requirement["kind"]) =>
    setRequirements((list) => [...list, { id: crypto.randomUUID().slice(0, 8), kind, weight: 2, label: "", detail: "", question: "" }]);

  const before = new Map(role.requirements.map((item) => [item.id, item]));
  const needsReading = requirements.some((item) => {
    const old = before.get(item.id);
    return !old || old.label !== item.label || old.detail !== item.detail;
  });

  async function save() {
    const unnamed = requirements.find((item) => item.label.trim().length < 2);
    if (unnamed) return setError("Give every requirement a short name, or remove it.");
    setSaving(true);
    setError("");
    try {
      await onSave({ title, company, requirements });
      onDone();
    } catch (problem) {
      setError(messageOf(problem));
      setSaving(false);
    }
  }

  const group = (kind: Requirement["kind"], heading: string, help: string) => {
    const items = requirements.filter((item) => item.kind === kind);
    return (
      <section className="card brief-group">
        <header>
          <div><h2>{heading} <span className="count">{items.length}</span></h2><p className="soft">{help}</p></div>
          <button type="button" disabled={requirements.length >= MAX_REQUIREMENTS} onClick={() => add(kind)}>
            <Plus /> Add
          </button>
        </header>
        <ul>
          {items.map((item) => (
            <li key={item.id} className="requirement">
              <div className="requirement-text">
                <input className="inline strong" aria-label="Requirement" value={item.label} maxLength={80} placeholder="What you need, in a few words" onChange={(event) => edit(item.id, { label: event.target.value })} />
                <textarea className="inline" aria-label="What counts as evidence" rows={1} maxLength={300} value={item.detail} placeholder="What in a resume would count as evidence?" onChange={(event) => edit(item.id, { detail: event.target.value })} />
                <label className="ask-line"><MessageCircleQuestion /><span className="sr-only">Question if the resume doesn't say</span>
                  <textarea className="inline" rows={1} value={item.question} maxLength={240} placeholder="What to ask if the resume doesn't say" onChange={(event) => edit(item.id, { question: event.target.value })} />
                </label>
              </div>
              <div className="requirement-controls">
                <WeightPicker requirement={item} onChange={(weight) => edit(item.id, { weight })} />
                <button type="button" className="icon" title={kind === "must" ? "Make it nice to have" : "Make it a must-have"} aria-label={`${item.label || "Requirement"}: ${kind === "must" ? "make it nice to have" : "make it a must-have"}`} onClick={() => edit(item.id, { kind: kind === "must" ? "nice" : "must" })}><ArrowDownUp /></button>
                <button type="button" className="icon" title="Remove" aria-label={`Remove ${item.label || "requirement"}`} onClick={() => setRequirements((list) => list.filter((other) => other.id !== item.id))}><Trash2 /></button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <main className="brief">
      <header className="stage-head">
        <div className="names">
          <input className="inline" aria-label="Company" value={company} maxLength={120} placeholder="Add the company" onChange={(event) => setCompany(event.target.value)} />
          <input className="inline title" aria-label="Role" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} />
          <p className="soft">Every resume is checked against this list and nothing else. Click anything to change it.</p>
        </div>
      </header>
      {group("must", "Must-haves", "A resume that conflicts with one of these won't reach your call list.")}
      {group("nice", "Nice to have", "These decide the order among people who meet the must-haves.")}
      <details className="card jd"><summary>Original job description</summary><p>{role.jd}</p></details>
      <button type="button" className="quiet danger" onClick={onDelete}><Trash2 /> Delete this role</button>
      <div className="action-bar">
        {error ? <p className="error" role="alert">{error}</p>
          : <p className="soft">{needsReading && resumes > 0 ? `You changed what a requirement means, so ${resumes} resumes will be read again.` : "Happy with the list?"}</p>}
        <button type="button" className="primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Use this brief"} <ArrowRight /></button>
      </div>
    </main>
  );
}

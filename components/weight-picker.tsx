"use client";
import type { Requirement } from "@/lib/types";

const LEVELS = [[1, "Low"], [2, "Medium"], [3, "High"]] as const;

export function WeightPicker({ requirement, onChange }: { requirement: Requirement; onChange: (weight: Requirement["weight"]) => void }) {
  return (
    <fieldset className="segments">
      <legend className="sr-only">How much {requirement.label || "this"} matters</legend>
      {LEVELS.map(([value, label]) => (
        <label key={value}>
          <input type="radio" name={`weight-${requirement.id}`} checked={requirement.weight === value} onChange={() => onChange(value)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

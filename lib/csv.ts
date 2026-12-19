import { findingFor, LANE_NAME, VERDICT_LABEL, type Lane, type Ranked } from "./ranking";
import type { Role } from "./types";

const ORDER: Lane[] = ["call", "next", "ask", "pass"];

export function downloadCallList(role: Role, ranked: Ranked[]): void {
  const link = document.createElement("a");
  // The leading mark tells Excel the file is UTF-8, so names keep their accents.
  link.href = URL.createObjectURL(new Blob(["\ufeff" + callListCsv(role, ranked)], { type: "text/csv" }));
  link.download = `${role.title.replace(/[^\w ]+/g, "")} call list.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function callListCsv(role: Role, ranked: Ranked[]): string {
  const header = ["List", "Name", "Email", "Phone", "Reason", ...role.requirements.flatMap((item) => [item.label, `${item.label} evidence`])];
  const rows = [...ranked].sort((a, b) => ORDER.indexOf(a.lane) - ORDER.indexOf(b.lane)).map(({ candidate, lane, reason }) => [
    LANE_NAME[lane], candidate.name, candidate.contact.email ?? "", candidate.contact.phone ?? "", reason,
    ...role.requirements.flatMap((item) => {
      const finding = findingFor(candidate, item.id);
      return [VERDICT_LABEL[finding?.verdict ?? "not_stated"], finding?.verdict === "unverified" ? "" : finding?.quote ?? ""];
    }),
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

/** Resume text is untrusted, so a cell must never start a spreadsheet formula. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

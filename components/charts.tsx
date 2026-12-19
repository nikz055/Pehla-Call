import type { ReactNode } from "react";
import { LANE_NAME, type Lane } from "@/lib/ranking";

/** Shows its note on hover and on keyboard focus. */
export function Tip({ note, className = "", style, children }: { note: string; className?: string; style?: React.CSSProperties; children?: ReactNode }) {
  return <span className={`tip ${className}`} style={style} data-note={note} tabIndex={0} role="img" aria-label={note}>{children}</span>;
}

const LANES: Lane[] = ["call", "next", "ask", "pass"];

export function LaneBar({ lanes, size = "thin" }: { lanes: Record<Lane, number>; size?: "thin" | "tall" }) {
  const total = LANES.reduce((sum, lane) => sum + lanes[lane], 0);
  if (total === 0) return null;
  return (
    <div className={`lane-bar ${size}`}>
      {LANES.filter((lane) => lanes[lane] > 0).map((lane) => (
        <Tip key={lane} className={`fill-${lane}`} style={{ flexGrow: lanes[lane] }} note={`${LANE_NAME[lane]}: ${lanes[lane]} of ${total}`}>
          {size === "tall" && lanes[lane] / total > 0.06 ? lanes[lane] : null}
        </Tip>
      ))}
    </div>
  );
}

export function LaneLegend() {
  return (
    <ul className="legend">
      {LANES.map((lane) => <li key={lane}><i className={`fill-${lane}`} /> {LANE_NAME[lane]}</li>)}
    </ul>
  );
}

export function Stat({ value, label, note }: { value: ReactNode; label: string; note?: string }) {
  return <div className="card stat"><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>;
}

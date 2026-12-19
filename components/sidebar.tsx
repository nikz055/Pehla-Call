import Link from "next/link";
import { BarChart3, ListChecks, Megaphone, PhoneCall, Plus, type LucideIcon } from "lucide-react";
import { Brand } from "./brand";
import type { View } from "./role-workspace";

export type RoleLink = { id: string; title: string };

type Props = { roles: RoleLink[]; openId: string; view: View; counts: Partial<Record<View, string>>; onShow: (view: View) => void };

const VIEWS: [View, string, LucideIcon][] = [
  ["brief", "Brief", ListChecks],
  ["calls", "Call list", PhoneCall],
  ["insights", "Insights", BarChart3],
  ["post", "Job post", Megaphone],
];

export function Sidebar({ roles, openId, view, counts, onShow }: Props) {
  return (
    <aside className="side">
      <Brand />
      <nav aria-label="Roles">
        <ul className="side-roles">
          {roles.map((role) => role.id === openId ? (
            <li key={role.id} className="side-open">
              <strong>{role.title}</strong>
              {VIEWS.map(([key, label, Icon]) => (
                <button key={key} type="button" aria-current={view === key ? "page" : undefined} onClick={() => onShow(key)}>
                  <Icon /> {label} {counts[key] && <span className="side-count">{counts[key]}</span>}
                </button>
              ))}
            </li>
          ) : (
            <li key={role.id}><Link href={`/roles/${role.id}?view=calls`}>{role.title}</Link></li>
          ))}
        </ul>
      </nav>
      <Link href="/#start" className="side-new"><Plus /> New role</Link>
    </aside>
  );
}

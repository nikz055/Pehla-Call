import Link from "next/link";
import { headers } from "next/headers";
import { ArrowRight, FileText, ListChecks, PhoneCall } from "lucide-react";
import { Brand } from "@/components/brand";
import { NewRole } from "@/components/new-role";
import { OpenSample } from "@/components/open-sample";
import { Showcase } from "@/components/showcase";
import { LaneBar, LaneLegend, Stat } from "@/components/charts";
import { countLanes } from "@/lib/insights";
import { rankCandidates } from "@/lib/ranking";
import { listCandidates, listRoles } from "@/lib/store";
import { workspaceFrom } from "@/lib/workspace";

const STEPS = [
  { icon: ListChecks, title: "Agree on the brief", text: "Your job description becomes a short checklist. Fix it before any resume is read." },
  { icon: FileText, title: "Drop in the resumes", text: "Every verdict comes with a quote from the resume, and a check that the quote is real." },
  { icon: PhoneCall, title: "Make your calls", text: "Say how many calls you have time for. You get that many names, and what to ask each one." },
];

export default async function Home() {
  const listed = await listRoles(workspaceFrom(await headers()));
  const roles = await Promise.all(listed.map(async ({ role, candidates }) => ({
    role, candidates, lanes: countLanes(rankCandidates(await listCandidates(role.id), role.requirements, role.slots)),
  })));
  const total = (pick: (entry: (typeof roles)[number]) => number) => roles.reduce((sum, entry) => sum + pick(entry), 0);
  return (
    <main className="home">
      <section className="cover">
        <nav className="cover-nav" aria-label="Main">
          <Brand />
          {roles.length > 0 ? <a href="#roles">Your roles</a> : <span>“Pehla” is Hindi for “first”</span>}
        </nav>
        <div className="cover-text">
          <h1>Two hundred resumes. Five calls today. Which five?</h1>
          <p>Pehla Call reads every resume against your brief and hands you a call list, with the proof behind each name.</p>
          <div className="row">
            <a href="#start" className="button light">Start a role <ArrowRight /></a>
            <OpenSample />
          </div>
        </div>
        <Showcase />
      </section>

      <section className="start" id="start">
        <NewRole />
      </section>

      {roles.length > 0 && (
        <section className="home-section" id="roles">
          <h2>Your hiring today</h2>
          <div className="stats">
            <Stat label="Open roles" value={roles.length} />
            <Stat label="Resumes received" value={total(({ candidates }) => candidates)} />
            <Stat label="People to call" value={total(({ lanes }) => lanes.call)} />
            <Stat label="Questions to send" value={total(({ lanes }) => lanes.ask)} />
          </div>
          <LaneLegend />
          <ul className="role-cards">
            {roles.map(({ role, candidates, lanes }) => (
              <li key={role.id}>
                <Link href={`/roles/${role.id}${candidates > 0 ? "?view=calls" : ""}`}>
                  <strong>{role.title}</strong>
                  <span>{role.company || "Company not stated"}</span>
                  <LaneBar lanes={lanes} />
                  <span className="role-card-foot">
                    {candidates} {candidates === 1 ? "resume" : "resumes"}
                    {role.isSample && <span className="pill tone-next">Sample</span>}
                    {role.publishedAt && <span className="pill tone-call">Post is live</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="home-section">
        <h2>From a pile to a phone list</h2>
        <ol className="steps">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <li key={title}><Icon /><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
      </section>
    </main>
  );
}

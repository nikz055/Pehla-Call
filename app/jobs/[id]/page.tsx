import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ApplyForm } from "@/components/apply-form";
import { jobPostingJsonLd, SECTIONS } from "@/lib/posting";
import { publishedRole } from "@/lib/store";

type Props = { params: Promise<{ id: string }> };
const load = cache(publishedRole);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const role = await load((await params).id);
  if (!role?.posting) return { title: "Job not found" };
  return {
    title: role.posting.headline,
    description: role.posting.intro.slice(0, 160),
    // Sample roles aren't real jobs, so search engines shouldn't list them.
    ...(role.isSample && { robots: { index: false } }),
  };
}

export default async function JobPage({ params }: Props) {
  const role = await load((await params).id);
  if (!role?.posting) notFound();
  const { posting } = role;
  const questions = role.requirements.filter((item) => posting.askIds.includes(item.id)).map(({ id, question }) => ({ id, question }));
  return (
    <main className="job">
      {!role.isSample && (
        // Escaping "<" keeps posting text from closing the script tag.
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostingJsonLd(role, posting)).replace(/</g, "\\u003c") }} />
      )}
      {role.isSample && <p className="sample-note">This is a demo job post. Please don't send a real application.</p>}
      <header className="cover">
        {role.company && <p>{role.company}</p>}
        <h1>{posting.headline}</h1>
        <p className="lede">{posting.intro}</p>
      </header>
      <div className="job-body">
        {SECTIONS.filter(([key]) => posting[key].length > 0).map(([key, title]) => (
          <section key={key}><h2>{title}</h2><ul>{posting[key].map((line) => <li key={line}>{line}</li>)}</ul></section>
        ))}
      </div>
      <ApplyForm roleId={role.id} questions={questions} company={role.company} />
    </main>
  );
}

import type { PostingFacets } from "./types";

type Platform = {
  id: string;
  name: string;
  url: string;
  countries: PostingFacets["country"][] | "any";
  families: PostingFacets["family"][] | "any";
  levels: PostingFacets["levels"] | "any";
  /** Where most people look first, whatever the job. */
  reach?: boolean;
  /** Reaches people who filter for remote work. */
  remote?: boolean;
  cost: "free" | "free_limited" | "paid";
  /** What a hiring team gets for free, or what it pays for. Checked 19 December 2026. */
  terms: string;
  strength: string;
};

const PLATFORMS: Platform[] = [
  {
    id: "linkedin", name: "LinkedIn", url: "https://www.linkedin.com/talent/post-a-job",
    countries: "any", families: "any", levels: ["entry", "mid", "senior"], reach: true, remote: true, cost: "free_limited",
    terms: "One free post at a time, live for up to 14 days, usually capped at 10 to 30 applicants.",
    strength: "you can see each person's work history before you reply",
  },
  {
    id: "naukri", name: "Naukri", url: "https://recruit.naukri.com/",
    countries: ["IN"], families: "any", levels: ["entry", "mid", "senior"], reach: true, cost: "free_limited",
    terms: "One free post at a time, live for 7 days, up to 50 applicants.",
    strength: "it has the widest reach among people actively looking in India",
  },
  {
    id: "indeed", name: "Indeed", url: "https://employers.indeed.com/",
    countries: "any", families: "any", levels: ["entry", "mid"], remote: true, cost: "free_limited",
    terms: "Free posts are available. They drop down the results over time unless sponsored.",
    strength: "it brings volume quickly for common job titles",
  },
  {
    id: "wellfound", name: "Wellfound", url: "https://wellfound.com/recruit",
    countries: "any", families: ["tech", "marketing"], levels: ["entry", "mid", "senior"], remote: true, cost: "free",
    terms: "Free job listings. Promotion and sourcing tools are paid.",
    strength: "people there expect small teams and broad roles",
  },
  {
    id: "internshala", name: "Internshala", url: "https://internshala.com/employers",
    countries: ["IN"], families: ["tech", "marketing", "sales", "operations"], levels: ["intern", "entry"], remote: true, cost: "free_limited",
    terms: "One free listing a month, showing the first 20 applications.",
    strength: "it is built for students and first jobs",
  },
  {
    id: "unstop", name: "Unstop", url: "https://unstop.com/employers/source-candidates/jobs-internships-listings-jobboard",
    countries: ["IN"], families: ["tech", "marketing"], levels: ["intern", "entry"], cost: "free",
    terms: "Free job and internship posts. Branding and assessments are paid.",
    strength: "you can ask for a task instead of a resume",
  },
  {
    id: "instahyre", name: "Instahyre", url: "https://www.instahyre.com/employers/",
    countries: ["IN"], families: ["tech"], levels: ["mid", "senior"], cost: "free_limited",
    terms: "A few free job slots. Premium prices are given on request.",
    strength: "it suggests experienced tech people who aren't applying anywhere",
  },
  {
    id: "mba", name: "Mortgage Bankers Association job board", url: "https://www.mba.org/",
    countries: ["US"], families: ["mortgage_finance"], levels: ["entry", "mid", "senior"], cost: "paid",
    terms: "Paid posts. Check current prices when you post.",
    strength: "everyone reading it already works in mortgage lending",
  },
  {
    id: "ziprecruiter", name: "ZipRecruiter", url: "https://www.ziprecruiter.com/post-a-job",
    countries: ["US"], families: ["mortgage_finance", "sales", "operations", "marketing"], levels: ["entry", "mid"], cost: "paid",
    terms: "Paid plans. It copies one post to many smaller job boards.",
    strength: "one post reaches many local boards",
  },
];

export type PlatformPick = {
  id: string;
  name: string;
  url: string;
  terms: string;
  advice: "start" | "add" | "skip";
  why: string;
};

const HOW_MANY_TO_START = 3;

/** Same facts about the role, same picks. The reasons are the rules that fired. */
export function pickPlatforms(facets: PostingFacets): PlatformPick[] {
  const suitable: { platform: Platform; points: number; why: string }[] = [];
  const skipped: PlatformPick[] = [];
  for (const platform of PLATFORMS) {
    const blocker = mismatch(platform, facets);
    if (blocker) skipped.push({ ...listing(platform), advice: "skip", why: blocker });
    else suitable.push({ platform, ...fit(platform, facets) });
  }
  const picks = suitable
    .sort((a, b) => b.points - a.points)
    .map(({ platform, why }, index): PlatformPick => ({
      ...listing(platform), advice: index < HOW_MANY_TO_START ? "start" : "add", why,
    }));
  return [...picks, ...skipped];
}

function listing({ id, name, url, terms }: Platform) {
  return { id, name, url, terms };
}

function mismatch(platform: Platform, facets: PostingFacets): string | null {
  if (platform.countries !== "any" && !platform.countries.includes(facets.country)) {
    return `Its audience is in ${platform.countries.map((code) => COUNTRY[code]).join(" and ")}, and this role isn't.`;
  }
  if (platform.families !== "any" && !platform.families.includes(facets.family)) {
    return `Few people doing ${FAMILY[facets.family]} look here.`;
  }
  if (platform.levels !== "any" && !platform.levels.some((level) => facets.levels.includes(level))) {
    return `It isn't aimed at ${facets.levels.map((level) => LEVEL[level]).join(" or ")}.`;
  }
  return null;
}

function fit(platform: Platform, facets: PostingFacets): { points: number; why: string } {
  const isSpecialist = platform.families !== "any" && platform.families.length <= 2;
  const isForJuniors = platform.levels !== "any" && platform.levels.every((level) => level === "intern" || level === "entry");
  const rules: [applies: boolean, points: number, reason: string][] = [
    [isSpecialist, 2, `it's focused on ${FAMILY[facets.family]}`],
    [isForJuniors, 2, ""],
    [Boolean(platform.reach), 2, ""],
    [Boolean(platform.remote) && facets.remote, 2, "people can filter for remote work"],
    [platform.countries !== "any", 1, ""],
    [platform.cost !== "paid", 1, ""],
  ];
  const fired = rules.filter(([applies]) => applies);
  const reasons = [...fired.map(([, , reason]) => reason).filter(Boolean), platform.strength];
  const sentence = reasons.join(", and ");
  return {
    points: fired.reduce((sum, [, points]) => sum + points, 0),
    why: `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`,
  };
}

const COUNTRY = { IN: "India", US: "the United States", other: "other countries" };
const FAMILY = {
  tech: "software work", marketing: "marketing work", mortgage_finance: "mortgage and finance work",
  sales: "sales work", operations: "operations work", other: "this kind of work",
};
const LEVEL = { intern: "interns", entry: "people early in their career", mid: "people with some experience", senior: "senior people" };

import type { Requirement } from "../lib/types";

/** Written for this project from the public facts in the buildathon brief. */
export const SAMPLE_JD = `AI-First Software Engineer
SuperKreatives (remote, India, full-time)

SuperKreatives is a marketing agency that helps mortgage professionals build a strong online presence through social media, content and the digital tools that bring them clients. We are adding more AI and automation to how we serve those clients.

What you will do
- Take a client brief from zero to a working product: understand the problem, plan it, build it and ship it.
- Build websites, AI chatbots and agents for mortgage and finance brands.
- Connect APIs, a backend and a database, deploy the result and keep it running.
- Work directly with the team and own live client projects.

What you need
- You have taken at least one product from idea to live, working users.
- JavaScript or TypeScript, with Node.js and Express.
- MongoDB or MySQL, and REST APIs.
- You already build with AI coding tools such as Cursor, Copilot, Claude or ChatGPT.
- You must be able to join immediately.

A plus
- Experience with LLM APIs, chatbots or agents.
- WordPress.
- CI/CD.
- Any work in mortgage or finance.

Open to students, freshers, working professionals and self-taught builders.`;

export const SAMPLE_ROLE = { title: "AI-First Software Engineer", company: "SuperKreatives", jd: SAMPLE_JD };

const must = (id: string, weight: 1 | 2 | 3, label: string, detail: string, question: string): Requirement =>
  ({ id, kind: "must", weight, label, detail, question });
const nice = (id: string, weight: 1 | 2 | 3, label: string, detail: string, question: string): Requirement =>
  ({ id, kind: "nice", weight, label, detail, question });

export const SAMPLE_REQUIREMENTS: Requirement[] = [
  must("shipped", 3, "Shipped a live product", "Took something they built to real users, such as a deployed app, client site or store listing with usage. A course project nobody used is only partial.", "Which product have you taken from idea to live users, and where can we see it?"),
  must("node", 3, "JavaScript and Node.js", "Built a backend or full-stack app with Node.js, Express, NestJS or Next.js.", "Have you built a backend in Node.js? Tell us about one."),
  must("database", 2, "MongoDB or MySQL", "Used MongoDB, MySQL or a close equivalent such as PostgreSQL in a project.", "Which databases have you used in a project you built?"),
  must("aitools", 2, "Builds with AI coding tools", "Uses tools such as Cursor, Copilot, Claude or ChatGPT to write software.", "Which AI coding tools do you use, and how?"),
  must("join", 3, "Can join immediately", "Says they are available now or within about two weeks. A notice period over a month contradicts this.", "When could you start full-time?"),
  nice("llm", 3, "LLM APIs, chatbots or agents", "Built something on an LLM API, a chatbot or an agent.", "Have you built anything on an LLM API?"),
  nice("wordpress", 1, "WordPress", "Built or maintained WordPress sites, themes or plugins.", "Have you worked with WordPress?"),
  nice("cicd", 1, "CI/CD", "Set up automated tests or deployment, for example with GitHub Actions.", "Have you set up CI/CD for a project?"),
  nice("finance", 2, "Mortgage or finance work", "Built for, or worked in, lending, mortgage, banking, insurance or accounting.", "Have you worked on anything in finance or mortgages?"),
];

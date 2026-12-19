/** Writes the fictional resumes as real PDF and Word files. Needs Chrome: CHROME_PATH=... npm run samples */
import { mkdirSync, writeFileSync } from "node:fs";
import { Document, HeadingLevel, Packer, Paragraph } from "docx";
import { chromium } from "playwright-core";
import { SAMPLE_RESUMES, type SampleResume } from "../samples/resumes";

const OUT = "public/samples";
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function page(resume: SampleResume): string {
  const sections = resume.body.map(
    ([heading, lines]) => `<h2>${heading}</h2><ul>${lines.map((line) => `<li>${escape(line)}</li>`).join("")}</ul>`,
  );
  const head = `<header><h1>${resume.name}</h1><p>${resume.tagline}</p><p>${resume.contact.split(" | ").join("<br>")}</p></header>`;
  const shared = "body{margin:0;font-size:11pt;line-height:1.45}h1{font-size:21pt;margin:0}p{margin:3px 0}h2{font-size:12.5pt;margin:16px 0 4px}ul{margin:0;padding-left:17px}li{margin:3px 0}";
  const look = resume.style === "sidebar"
    ? "body{font-family:Arial,sans-serif;display:grid;grid-template-columns:200px 1fr;min-height:96vh}header{background:#e7edf3;padding:28px 18px}main{padding:22px 30px}"
    : "body{font-family:Georgia,'Liberation Serif',serif;padding:36px 46px}h2{border-bottom:1px solid #999}";
  return `<!doctype html><meta charset="utf-8"><style>${shared}${look}</style>${head}<main>${sections.join("")}</main>`;
}

function word(resume: SampleResume): Document {
  return new Document({
    sections: [{
      children: [
        new Paragraph({ text: resume.name, heading: HeadingLevel.TITLE }),
        new Paragraph(resume.tagline),
        new Paragraph(resume.contact),
        ...resume.body.flatMap(([heading, lines]) => [
          new Paragraph({ text: heading, heading: HeadingLevel.HEADING_2 }),
          ...lines.map((line) => new Paragraph({ text: line, bullet: { level: 0 } })),
        ]),
      ],
    }],
  });
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const tab = await browser.newPage();
for (const resume of SAMPLE_RESUMES) {
  if (resume.style === "word") {
    writeFileSync(`${OUT}/${resume.file}`, await Packer.toBuffer(word(resume)));
  } else {
    await tab.setContent(page(resume));
    await tab.pdf({ path: `${OUT}/${resume.file}`, format: "A4", printBackground: true });
  }
}
await browser.close();
console.log(`Wrote ${SAMPLE_RESUMES.length} files to ${OUT}`);

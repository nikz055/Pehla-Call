import { runTask } from "@/lib/ai/tasks";
import { route } from "@/lib/http";
import { allowAiCall } from "@/lib/limits";
import { findingFor, isSilent } from "@/lib/ranking";
import { redactForScreening } from "@/lib/redact";
import { ownedCandidate, saveCallBrief } from "@/lib/store";

export const maxDuration = 60;

export const POST = route<{ id: string }>(async ({ request, params, workspace }) => {
  const { candidate, role } = await ownedCandidate(workspace, params.id);
  if (candidate.callBrief) return { callBrief: candidate.callBrief };
  await allowAiCall(request);
  const evidence: string[] = [];
  const gaps: string[] = [];
  for (const requirement of role.requirements) {
    const finding = findingFor(candidate, requirement.id);
    if (!finding || isSilent(finding.verdict)) gaps.push(`${requirement.label} (${requirement.kind})`);
    else if (finding.verdict === "met") evidence.push(`${requirement.label}: "${finding.quote}"`);
    else gaps.push(`${requirement.label} (${requirement.kind}): ${finding.note}`);
  }
  const callBrief = await runTask("callBrief", {
    title: role.title, company: role.company, evidence, gaps,
    resume: redactForScreening(candidate.text, candidate.name),
  });
  const firstName = candidate.name.split(" ")[0]!;
  callBrief.emailBody = callBrief.emailBody.replaceAll("{name}", firstName).replaceAll("[candidate]", firstName);
  await saveCallBrief(candidate.id, callBrief);
  return { callBrief };
});

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { RoleWorkspace, type View } from "@/components/role-workspace";
import { UserError } from "@/lib/parse";
import { listCandidates, listRoles, ownedRole } from "@/lib/store";
import { workspaceFrom } from "@/lib/workspace";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> };

export const metadata: Metadata = { title: "Role" };

export default async function RolePage({ params, searchParams }: Props) {
  const workspace = workspaceFrom(await headers());
  const role = await ownedRole(workspace, (await params).id).catch((error) => {
    if (error instanceof UserError) notFound();
    throw error;
  });
  const { view } = await searchParams;
  const start: View = view === "calls" || view === "insights" || view === "post" ? view : "brief";
  const [candidates, roles] = await Promise.all([listCandidates(role.id), listRoles(workspace)]);
  return (
    <RoleWorkspace
      key={role.id} role={role} candidates={candidates} start={start}
      roles={roles.map((entry) => ({ id: entry.role.id, title: entry.role.title }))}
    />
  );
}

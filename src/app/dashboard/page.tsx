import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ProposalsDashboard,
  type DashboardProposal,
} from "@/components/dashboard/ProposalsDashboard";

export default async function DashboardPage() {
  const user = await requireUser();

  const proposals = await prisma.proposal.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      views: { select: { durationSec: true } },
      _count: { select: { views: true } },
    },
  });

  const rows: DashboardProposal[] = proposals.map((p) => ({
    id: p.id,
    slug: p.slug,
    clientName: p.clientName,
    title: p.title,
    status: p.status,
    totalAmount: p.totalAmount,
    createdAt: p.createdAt.toISOString(),
    viewsCount: p._count.views,
    viewsDurationSec: p.views.reduce((s, v) => s + v.durationSec, 0),
  }));

  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Загрузка…</div>}>
      <ProposalsDashboard proposals={rows} whatsapp={user.whatsapp} />
    </Suspense>
  );
}

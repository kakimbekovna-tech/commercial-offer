import Link from "next/link";
import { notFound } from "next/navigation";
import { DuplicateProposalButton } from "@/components/dashboard/DuplicateProposalButton";
import { ProposalForm } from "@/components/dashboard/ProposalForm";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isProposalImmutable } from "@/lib/proposals";
import { normalizeDiscountType, ProposalStatus } from "@/lib/types";

type PageProps = { params: { id: string } };

/** Local calendar date for <input type="date"> (avoids UTC day shift). */
function toDateInput(value: Date | null): string {
  if (!value) return "";
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, "0");
  const d = String(value.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default async function EditProposalPage({ params }: PageProps) {
  const user = await requireUser();
  const proposal = await prisma.proposal.findFirst({
    where: { id: params.id, userId: user.id },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });

  if (!proposal) notFound();

  if (isProposalImmutable(proposal.status)) {
    const closedLabel =
      proposal.status === ProposalStatus.APPROVED
        ? "согласовано"
        : "истекло";
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          КП {closedLabel}
        </h1>
        <p className="text-sm text-slate-600">
          Это предложение нельзя редактировать. Создайте копию через
          «Дублировать», если нужно изменить условия.
        </p>
        <div className="flex flex-wrap gap-3">
          <DuplicateProposalButton
            proposalId={proposal.id}
            size="default"
            variant="default"
          />
          <Button asChild variant="outline">
            <Link href="/dashboard">К списку</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/p/${proposal.slug}`} target="_blank">
              Открыть как клиент
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const status =
    proposal.status === ProposalStatus.DRAFT
      ? ProposalStatus.DRAFT
      : ProposalStatus.SENT;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Редактирование КП
          </h1>
          <p className="mt-1 break-all text-sm text-slate-500">
            {proposal.clientName} · /p/{proposal.slug}
          </p>
        </div>
        <DuplicateProposalButton
          proposalId={proposal.id}
          size="sm"
          variant="outline"
        />
      </div>
      <ProposalForm
        mode="edit"
        proposalId={proposal.id}
        defaultValues={{
          clientName: proposal.clientName,
          title: proposal.title,
          status,
          validUntil: toDateInput(proposal.validUntil),
          discountAmount: proposal.discountAmount,
          discountType: normalizeDiscountType(proposal.discountType),
          prepaymentPercent: proposal.prepaymentPercent,
          termsText: proposal.termsText ?? "",
          items: proposal.items.map((item) => ({
            id: item.id,
            title: item.title,
            description: item.description ?? "",
            quantity: item.quantity,
            unit: item.unit,
            price: item.price,
            isOptional: item.isOptional,
            isSelected: item.isSelected,
          })),
        }}
      />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicProposalClient } from "@/components/proposal/PublicProposalClient";
import type { PublicProposalData } from "@/components/proposal/types";
import { prisma } from "@/lib/prisma";
import { markExpiredIfNeeded } from "@/lib/proposals";
import { ProposalStatus } from "@/lib/types";

type PageProps = {
  params: { slug: string };
};

async function getProposal(slug: string) {
  return prisma.proposal.findUnique({
    where: { slug },
    include: {
      items: { orderBy: { sortOrder: "asc" } },
      user: {
        select: {
          companyName: true,
          phone: true,
          whatsapp: true,
          telegramUsername: true,
          brandColor: true,
          logoUrl: true,
          requisites: true,
        },
      },
    },
  });
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const proposal = await getProposal(params.slug);
  if (!proposal) {
    return { title: "КП не найдено", robots: { index: false, follow: false } };
  }

  const company = proposal.user.companyName || "Исполнитель";
  return {
    title: `КП: ${proposal.title} — ${company}`,
    description: `Коммерческое предложение для ${proposal.clientName}`,
    robots: { index: false, follow: false },
  };
}

export default async function PublicProposalPage({ params }: PageProps) {
  const proposal = await getProposal(params.slug);
  if (!proposal) notFound();

  const expired = await markExpiredIfNeeded(proposal);
  const status = expired ? ProposalStatus.EXPIRED : proposal.status;

  const data: PublicProposalData = {
    id: proposal.id,
    slug: proposal.slug,
    clientName: proposal.clientName,
    title: proposal.title,
    status,
    validUntil: proposal.validUntil?.toISOString() ?? null,
    discountAmount: proposal.discountAmount,
    discountType: proposal.discountType,
    prepaymentPercent: proposal.prepaymentPercent,
    termsText: proposal.termsText,
    totalAmount: proposal.totalAmount,
    approvedAt: proposal.approvedAt?.toISOString() ?? null,
    urgency: proposal.urgency,
    approverName: proposal.approverName,
    approverPhone: proposal.approverPhone,
    createdAt: proposal.createdAt.toISOString(),
    items: proposal.items.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      price: item.price,
      isOptional: item.isOptional,
      isSelected: item.isSelected,
      sortOrder: item.sortOrder,
    })),
    company: {
      companyName: proposal.user.companyName,
      phone: proposal.user.phone,
      whatsapp: proposal.user.whatsapp,
      telegramUsername: proposal.user.telegramUsername,
      brandColor: proposal.user.brandColor,
      logoUrl: proposal.user.logoUrl,
      requisites: proposal.user.requisites,
    },
  };

  return <PublicProposalClient proposal={data} />;
}

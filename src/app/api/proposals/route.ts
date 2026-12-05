import { requireUser } from "@/lib/auth";
import {
  handleRouteError,
  jsonCreated,
  jsonOk,
  parseJsonBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import {
  computeTotalFromInput,
  generateUniqueSlug,
} from "@/lib/proposals";
import { normalizeDiscountType } from "@/lib/types";
import { createProposalSchema } from "@/lib/validators/proposal";

export async function GET() {
  try {
    const user = await requireUser();
    const proposals = await prisma.proposal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { views: true } },
      },
    });
    return jsonOk(proposals);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJsonBody(request, createProposalSchema);

    const discountType = normalizeDiscountType(body.discountType);
    const calc = computeTotalFromInput({
      items: body.items,
      discountType,
      discountAmount: body.discountAmount,
      prepaymentPercent: body.prepaymentPercent,
    });
    const slug = await generateUniqueSlug();

    const proposal = await prisma.proposal.create({
      data: {
        slug,
        userId: user.id,
        clientName: body.clientName,
        title: body.title,
        status: body.status,
        validUntil: body.validUntil ?? null,
        discountAmount: body.discountAmount,
        discountType,
        prepaymentPercent: body.prepaymentPercent,
        termsText: body.termsText ?? null,
        totalAmount: calc.total,
        items: {
          create: body.items.map((item, index) => ({
            title: item.title,
            description: item.description ?? null,
            quantity: item.quantity,
            unit: item.unit,
            price: item.price,
            isOptional: item.isOptional,
            isSelected: item.isOptional ? item.isSelected : true,
            sortOrder: item.sortOrder ?? index,
          })),
        },
      },
      include: {
        items: { orderBy: { sortOrder: "asc" } },
        _count: { select: { views: true } },
      },
    });

    return jsonCreated(proposal);
  } catch (err) {
    return handleRouteError(err);
  }
}

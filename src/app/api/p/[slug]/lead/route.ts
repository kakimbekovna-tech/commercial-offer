import {
  BadRequestError,
  handleRouteError,
  jsonOk,
  NotFoundError,
  parseJsonBody,
  TooManyRequestsError,
} from "@/lib/api";
import { enqueueClientNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { markExpiredIfNeeded } from "@/lib/proposals";
import {
  buildQuizConfig,
  calculateQuizEstimate,
} from "@/lib/quiz-calculator";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/request-meta";
import { ProposalStatus } from "@/lib/types";
import { quizLeadSchema } from "@/lib/validators/proposal";

type RouteContext = { params: { slug: string } };

const LEAD_LIMIT = 12;
const LEAD_WINDOW_MS = 60_000;

export async function POST(request: Request, context: RouteContext) {
  try {
    const meta = getRequestMeta(request);
    const limited = checkRateLimit({
      key: `quiz-lead:${meta.ipHash}`,
      limit: LEAD_LIMIT,
      windowMs: LEAD_WINDOW_MS,
    });
    if (!limited.ok) {
      throw new TooManyRequestsError(
        "Слишком много заявок. Попробуйте позже.",
        limited.retryAfterSec
      );
    }

    const slug = context.params.slug;
    const body = await parseJsonBody(request, quizLeadSchema);

    const proposal = await prisma.proposal.findUnique({
      where: { slug },
      include: {
        user: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!proposal) {
      throw new NotFoundError("КП не найдено");
    }

    if (proposal.status === ProposalStatus.EXPIRED) {
      throw new BadRequestError(
        "Срок действия этого коммерческого предложения истёк"
      );
    }

    if (await markExpiredIfNeeded(proposal)) {
      throw new BadRequestError(
        "Срок действия этого коммерческого предложения истёк"
      );
    }

    // Server-side estimate — never trust a client-supplied total.
    const config = buildQuizConfig({
      title: proposal.title,
      items: proposal.items,
    });
    const estimate = calculateQuizEstimate({
      config,
      selectedService: body.serviceId,
      volume: body.volume,
      selectedOptionIds: body.selectedOptionIds,
    });

    if (!estimate.serviceTitle) {
      throw new BadRequestError("Выберите тип услуги");
    }

    const urgency = body.selectedOptionIds.includes("rush")
      ? "rush"
      : "standard";
    const optionTitles = estimate.addonLines.map((line) => line.title);

    // Persist contact for follow-up without forcing APPROVED
    // (lead ≠ formal approve of the full КП composition).
    await prisma.proposal.update({
      where: { id: proposal.id },
      data: {
        approverName: body.contactName,
        approverPhone: body.contactPhone,
        urgency,
        totalAmount: estimate.total,
      },
    });

    enqueueClientNotification({
      type: "QUIZ_LEAD",
      chatId: proposal.user.telegramChatId,
      clientName: proposal.clientName,
      title: proposal.title,
      contactName: body.contactName,
      contactPhone: body.contactPhone,
      serviceTitle: estimate.serviceTitle,
      volumeLabel: `${estimate.volume} ${estimate.volumeUnit}`,
      optionTitles,
      totalAmount: estimate.total,
      slug: proposal.slug,
    });

    return jsonOk({
      recorded: true,
      contact: {
        name: body.contactName,
        phone: body.contactPhone,
      },
      totalAmount: estimate.total,
      urgency,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

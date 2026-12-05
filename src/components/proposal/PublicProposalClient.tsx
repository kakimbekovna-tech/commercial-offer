"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  MessageCircle,
  Phone,
  Printer,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  calculateProposal,
  formatMoney,
  lineTotal,
} from "@/lib/calculations";
import { normalizeDiscountType, ProposalStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ProposalQuizCalculator } from "./ProposalQuizCalculator";
import { ProposalTracker } from "./ProposalTracker";
import type { PublicProposalData } from "./types";

function formatRuDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

type Props = {
  proposal: PublicProposalData;
};

export function PublicProposalClient({ proposal }: Props) {
  const brand = proposal.company.brandColor || "#0F172A";
  const locked =
    proposal.status === ProposalStatus.APPROVED ||
    proposal.status === ProposalStatus.EXPIRED;

  const [status] = useState(proposal.status);
  const [quizTotal, setQuizTotal] = useState(0);
  const [focusLeadToken, setFocusLeadToken] = useState(0);
  const [leadSuccessOpen, setLeadSuccessOpen] = useState(false);
  const [whatsappHref, setWhatsappHref] = useState<string | null>(null);

  const isExpired =
    !!proposal.validUntil &&
    new Date(proposal.validUntil).getTime() < Date.now() &&
    status !== ProposalStatus.APPROVED;

  const isApproved = status === ProposalStatus.APPROVED;
  const canInteract = !isApproved && !isExpired;

  const printTotals = useMemo(
    () =>
      calculateProposal({
        items: proposal.items,
        discountType: normalizeDiscountType(proposal.discountType),
        discountAmount: proposal.discountAmount,
        prepaymentPercent: proposal.prepaymentPercent,
      }),
    [proposal]
  );

  const displayTotal = quizTotal > 0 ? quizTotal : printTotals.total;

  function focusLeadForm() {
    if (!canInteract) return;
    setFocusLeadToken((n) => n + 1);
    if (typeof document !== "undefined") {
      document.getElementById("proposal-quiz")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#ffffff_45%)] text-slate-900">
      <ProposalTracker slug={proposal.slug} enabled={!locked && !isExpired} />

      <div
        className="h-1.5 w-full print:h-2"
        style={{ backgroundColor: brand }}
        aria-hidden
      />

      <div className="mx-auto max-w-5xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom,0px))] pt-6 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10 lg:pb-16 lg:pt-10">
        <div className="space-y-8">
          <header className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                {proposal.company.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={proposal.company.logoUrl}
                    alt=""
                    className="h-10 w-10 rounded-md object-cover"
                  />
                ) : (
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-md text-sm font-semibold text-white"
                    style={{ backgroundColor: brand }}
                  >
                    {(proposal.company.companyName || "КП")
                      .slice(0, 1)
                      .toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="font-semibold tracking-tight text-slate-900">
                    {proposal.company.companyName || "Исполнитель"}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-500">
                    {proposal.company.phone ? (
                      <a
                        href={phoneHref(proposal.company.phone)}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {proposal.company.phone}
                      </a>
                    ) : null}
                    {proposal.company.whatsapp ? (
                      <a
                        href={`https://wa.me/${proposal.company.whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    ) : null}
                    {proposal.company.telegramUsername ? (
                      <a
                        href={`https://t.me/${proposal.company.telegramUsername.replace(/^@/, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Telegram
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isApproved ? (
                  <Badge variant="success">
                    Согласовано {formatRuDate(proposal.approvedAt)}
                  </Badge>
                ) : null}
                {isExpired ? (
                  <Badge variant="warning">
                    Срок действия спецпредложения истёк
                  </Badge>
                ) : null}
                {proposal.validUntil && !isExpired ? (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs text-slate-600 ring-1 ring-slate-200">
                    <CalendarDays className="h-3.5 w-3.5" />
                    Действует до {formatRuDate(proposal.validUntil)}
                  </span>
                ) : null}
              </div>
            </div>

            <div>
              <p className="text-sm text-slate-500">
                Коммерческое предложение для{" "}
                <span className="font-medium text-slate-800">
                  {proposal.clientName}
                </span>
              </p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                {proposal.title}
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                Создано {formatRuDate(proposal.createdAt)}
              </p>
            </div>
          </header>

          {leadSuccessOpen ? (
            <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 print:hidden">
              <h2 className="text-lg font-semibold text-emerald-900">
                Заявка принята
              </h2>
              <p className="mt-1 text-sm text-emerald-800">
                Ориентировочный расчёт зафиксирован. Напишите в WhatsApp за
                точной сметой.
              </p>
              {whatsappHref ? (
                <Button
                  asChild
                  className="mt-4 border-transparent text-white"
                  style={{ backgroundColor: brand }}
                >
                  <a href={whatsappHref} target="_blank" rel="noreferrer">
                    <MessageCircle className="h-4 w-4" />
                    Открыть WhatsApp
                  </a>
                </Button>
              ) : null}
            </section>
          ) : null}

          <div className="print:hidden">
            <ProposalQuizCalculator
              proposal={proposal}
              canInteract={canInteract}
              brand={brand}
              focusLeadToken={focusLeadToken}
              onEstimateChange={setQuizTotal}
              onLeadSubmitted={({ whatsappUrl }) => {
                setWhatsappHref(whatsappUrl);
                setLeadSuccessOpen(true);
              }}
            />
          </div>

          <section className="hidden print:block" data-print-block="true">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              Состав работ
            </h2>
            <ul className="mt-3 space-y-3">
              {proposal.items
                .filter((item) => !item.isOptional || item.isSelected)
                .map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-slate-300 p-4"
                  >
                    <div className="flex justify-between gap-3">
                      <div>
                        <p className="font-medium">{item.title}</p>
                        {item.description ? (
                          <p className="mt-1 text-sm text-slate-600">
                            {item.description}
                          </p>
                        ) : null}
                        <p className="mt-2 text-sm">
                          {item.quantity} {item.unit} × {formatMoney(item.price)}
                        </p>
                      </div>
                      <p className="font-semibold tabular-nums">
                        {formatMoney(lineTotal(item))}
                      </p>
                    </div>
                  </li>
                ))}
            </ul>
          </section>

          {(proposal.termsText || proposal.company.requisites) && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              {proposal.termsText ? (
                <div>
                  <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                    Условия и гарантии
                  </h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {proposal.termsText}
                  </p>
                </div>
              ) : null}
              {proposal.termsText && proposal.company.requisites ? (
                <Separator />
              ) : null}
              {proposal.company.requisites ? (
                <div>
                  <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                    Реквизиты
                  </h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {proposal.company.requisites}
                  </p>
                </div>
              ) : null}
            </section>
          )}
        </div>

        <aside className="mt-8 hidden print:mt-6 print:block lg:mt-0 lg:block">
          <SummaryPanel
            total={displayTotal}
            prepaymentPercent={proposal.prepaymentPercent}
            brand={brand}
            canInteract={canInteract}
            isApproved={isApproved}
            isExpired={isExpired}
            onLead={focusLeadForm}
            sticky
          />
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] backdrop-blur lg:hidden print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Ориентир</p>
            <p className="text-lg font-semibold tabular-nums transition-all duration-300">
              {formatMoney(displayTotal)}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              variant="outline"
              className="shrink-0 px-3"
              onClick={() => window.print()}
              aria-label="Скачать PDF / Печать"
            >
              <Printer className="h-4 w-4" />
              PDF
            </Button>
            <Button
              type="button"
              disabled={!canInteract}
              onClick={focusLeadForm}
              style={canInteract ? { backgroundColor: brand } : undefined}
              className={
                canInteract
                  ? "border-transparent text-white hover:opacity-90"
                  : undefined
              }
            >
              {isApproved
                ? "Согласовано"
                : isExpired
                  ? "Срок истёк"
                  : "Получить смету"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryPanel({
  total,
  prepaymentPercent,
  brand,
  canInteract,
  isApproved,
  isExpired,
  onLead,
  sticky,
}: {
  total: number;
  prepaymentPercent: number;
  brand: string;
  canInteract: boolean;
  isApproved: boolean;
  isExpired: boolean;
  onLead: () => void;
  sticky?: boolean;
}) {
  const prepayment = Math.round((total * prepaymentPercent) / 100);
  const remaining = Math.max(0, total - prepayment);

  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200 bg-white p-5 shadow-sm",
        sticky && "sticky top-8"
      )}
    >
      <h2 className="text-sm font-semibold text-slate-900">Расчёт квиза</h2>
      <div className="mt-4 space-y-2 text-sm">
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="font-semibold text-slate-900">Ориентир</span>
          <span className="text-xl font-semibold tabular-nums text-slate-900 transition-all duration-300">
            {formatMoney(total)}
          </span>
        </div>
        <Row
          label={`Предоплата (${prepaymentPercent}%)`}
          value={formatMoney(prepayment)}
        />
        <Row label="Остаток" value={formatMoney(remaining)} />
      </div>

      <div className="mt-5 space-y-2 print:hidden">
        <Button
          type="button"
          className="w-full border-transparent text-white hover:opacity-90"
          style={{ backgroundColor: canInteract ? brand : undefined }}
          disabled={!canInteract}
          onClick={onLead}
        >
          {isApproved
            ? "Уже согласовано"
            : isExpired
              ? "Срок истёк"
              : "Получить точную смету"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" />
          Скачать PDF / Печать
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-slate-600">
      <span>{label}</span>
      <span className="tabular-nums text-slate-900">{value}</span>
    </div>
  );
}

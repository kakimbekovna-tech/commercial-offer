"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  Send,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatMoney,
  URGENCY_OPTIONS,
  type UrgencyLevel,
} from "@/lib/calculations";
import {
  buildDetailedEstimateWhatsAppMessage,
  telegramShareUrl,
  whatsappShareUrl,
} from "@/lib/url";
import type { PublicProposalCompany, PublicProposalItem } from "./types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  title: string;
  total: number;
  urgency: UrgencyLevel;
  selectedOptions: PublicProposalItem[];
  selectedItemIds: string[];
  company: PublicProposalCompany;
  onApproved: () => void;
};

export function ApproveDialog({
  open,
  onOpenChange,
  slug,
  title,
  total,
  urgency,
  selectedOptions,
  selectedItemIds,
  company,
  onApproved,
}: Props) {
  const [phase, setPhase] = useState<"confirm" | "success">("confirm");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [whatsappHref, setWhatsappHref] = useState<string | null>(null);

  const urgencyLabel =
    URGENCY_OPTIONS.find((o) => o.id === urgency)?.label ?? "Обычные сроки";

  useEffect(() => {
    if (!open) {
      setPhase("confirm");
      setError(null);
      setLoading(false);
      setWhatsappHref(null);
    }
  }, [open]);

  async function approve() {
    const name = contactName.trim();
    const phone = contactPhone.trim();
    if (name.length < 2) {
      setError("Укажите имя");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setError("Введите телефон полностью (минимум 10 цифр)");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/p/${slug}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedItemIds,
          urgency,
          contactName: name,
          contactPhone: phone,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Не удалось согласовать");
      }

      const message = buildDetailedEstimateWhatsAppMessage({
        contactName: name,
        contactPhone: phone,
        title,
        totalLabel: formatMoney(total),
        urgencyLabel,
        selectedOptions: selectedOptions.map((o) => o.title),
      });
      setWhatsappHref(whatsappShareUrl(message, company.whatsapp));
      setPhase("success");
      onApproved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка согласования");
    } finally {
      setLoading(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setPhase("confirm");
      setError(null);
    }
    onOpenChange(next);
  }

  const successMessage = `Здравствуйте! Согласовал КП «${title}» на сумму ${formatMoney(total)}. Готов обсудить старт!`;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md print:hidden">
        {phase === "confirm" ? (
          <>
            <DialogHeader>
              <DialogTitle>Получить детальную смету</DialogTitle>
              <DialogDescription>
                Оставьте контакт — зафиксируем ориентир{" "}
                {formatMoney(total)} и откроем WhatsApp для скидки и детальной
                сметы.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-sm">
              <div className="rounded-lg bg-slate-50 px-4 py-3">
                <p className="text-slate-500">Ориентировочно к оплате</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                  {formatMoney(total)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Срочность: {urgencyLabel}
                </p>
              </div>

              {selectedOptions.length > 0 ? (
                <div>
                  <p className="mb-2 font-medium text-slate-900">
                    Выбранные опции
                  </p>
                  <ul className="space-y-1 text-slate-600">
                    {selectedOptions.map((item) => (
                      <li key={item.id}>• {item.title}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-slate-500">
                  Дополнительные опции не выбраны.
                </p>
              )}

              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="approve-contact-name">Имя</Label>
                  <Input
                    id="approve-contact-name"
                    autoComplete="name"
                    placeholder="Как к вам обращаться"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    disabled={loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="approve-contact-phone">Телефон</Label>
                  <Input
                    id="approve-contact-phone"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="+7 700 000 00 00"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>

              {error ? <p className="text-destructive">{error}</p> : null}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                Отмена
              </Button>
              <Button type="button" onClick={approve} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Отправить
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <DialogTitle className="text-center">Заявка принята</DialogTitle>
              <DialogDescription className="text-center">
                Напишите в WhatsApp, чтобы получить детальную смету и условия
                скидки.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-sm">
              {company.companyName ? (
                <p className="text-center font-medium text-slate-900">
                  {company.companyName}
                </p>
              ) : null}
              <div className="grid gap-2">
                <Button asChild>
                  <a
                    href={
                      whatsappHref ??
                      whatsappShareUrl(successMessage, company.whatsapp)
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Открыть WhatsApp
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <a
                    href={
                      company.telegramUsername
                        ? `https://t.me/${company.telegramUsername.replace(/^@/, "")}?text=${encodeURIComponent(successMessage)}`
                        : telegramShareUrl(successMessage)
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Send className="h-4 w-4" />
                    Написать в Telegram
                  </a>
                </Button>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                className="w-full"
                onClick={() => handleOpenChange(false)}
              >
                Закрыть
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Layers,
  Loader2,
  MessageCircle,
  Package,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/calculations";
import {
  buildQuizConfig,
  buildQuizWhatsAppMessage,
  calculateQuizEstimate,
  type QuizServiceId,
} from "@/lib/quiz-calculator";
import { whatsappShareUrl } from "@/lib/url";
import { cn } from "@/lib/utils";
import type { PublicProposalData } from "./types";

type LeadForm = { name: string; phone: string };

type Props = {
  proposal: PublicProposalData;
  canInteract: boolean;
  brand: string;
  /** Bump to force jump to step 3 (sidebar / mobile CTA). */
  focusLeadToken?: number;
  onEstimateChange?: (total: number) => void;
  onLeadSubmitted?: (payload: { whatsappUrl: string; total: number }) => void;
};

const SERVICE_ICONS = {
  layers: Layers,
  package: Package,
  sparkles: Sparkles,
} as const;

export function ProposalQuizCalculator({
  proposal,
  canInteract,
  brand,
  focusLeadToken = 0,
  onEstimateChange,
  onLeadSubmitted,
}: Props) {
  const config = useMemo(() => buildQuizConfig(proposal), [proposal]);

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [selectedService, setSelectedService] = useState<QuizServiceId | null>(
    null
  );
  const [volume, setVolume] = useState(config.volumeDefault);
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [leadForm, setLeadForm] = useState<LeadForm>({ name: "", phone: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

  const estimate = useMemo(
    () =>
      calculateQuizEstimate({
        config,
        selectedService,
        volume,
        selectedOptionIds: selectedOptions,
      }),
    [config, selectedService, volume, selectedOptions]
  );

  useEffect(() => {
    onEstimateChange?.(estimate.total);
  }, [estimate.total, onEstimateChange]);

  useEffect(() => {
    if (!focusLeadToken || !canInteract || done) return;
    setDirection("forward");
    setCurrentStep(3);
    setError(null);
  }, [focusLeadToken, canInteract, done]);

  const progressPct = currentStep === 1 ? 33 : currentStep === 2 ? 66 : 100;
  const progressLabel = `Шаг ${currentStep} из 3`;

  function goNext() {
    if (!canInteract || done) return;
    if (currentStep === 1 && !selectedService) {
      setError("Выберите тип услуги, чтобы продолжить");
      return;
    }
    setError(null);
    setDirection("forward");
    setCurrentStep((s) => (s === 3 ? 3 : ((s + 1) as 1 | 2 | 3)));
  }

  function goBack() {
    if (!canInteract || done) return;
    setError(null);
    setDirection("back");
    setCurrentStep((s) => (s === 1 ? 1 : ((s - 1) as 1 | 2 | 3)));
  }

  function toggleOption(id: string, checked: boolean) {
    setSelectedOptions((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((x) => x !== id);
    });
  }

  async function submitLead() {
    if (!canInteract || submitting || done) return;
    if (!selectedService) {
      setError("Сначала выберите услугу на шаге 1");
      setCurrentStep(1);
      return;
    }

    const name = leadForm.name.trim();
    const phone = leadForm.phone.trim();
    if (name.length < 2) {
      setError("Укажите имя");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setError("Введите телефон WhatsApp полностью (минимум 10 цифр)");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/p/${proposal.slug}/lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactName: name,
          contactPhone: phone,
          serviceId: selectedService,
          volume: estimate.volume,
          selectedOptionIds: selectedOptions,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Не удалось отправить заявку");
      }

      const serverTotal =
        typeof json.totalAmount === "number" ? json.totalAmount : estimate.total;
      const authoritativeEstimate = { ...estimate, total: serverTotal };

      const message = buildQuizWhatsAppMessage({
        contactName: name,
        contactPhone: phone,
        proposalTitle: proposal.title,
        estimate: authoritativeEstimate,
      });
      const href = whatsappShareUrl(message, proposal.company.whatsapp);
      setWhatsappUrl(href);
      setDone(true);
      onLeadSubmitted?.({ whatsappUrl: href, total: serverTotal });
      if (typeof window !== "undefined") {
        window.open(href, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка отправки");
    } finally {
      setSubmitting(false);
    }
  }

  if (!canInteract && !done) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
        Квиз-калькулятор недоступен: КП уже закрыто или срок истёк.
      </section>
    );
  }

  return (
    <section
      id="proposal-quiz"
      className="scroll-mt-6 space-y-4"
      aria-label="Квиз-калькулятор стоимости"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3 text-sm text-slate-500">
          <span>
            {progressLabel}
            <span className="ml-2 tabular-nums text-slate-400">{progressPct}%</span>
          </span>
          <span className="font-medium tabular-nums text-slate-800 transition-all duration-300">
            {currentStep === 3 ? "Итоговая смета" : "Предварительный расчет"}:{" "}
            {formatMoney(estimate.total)}
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={progressLabel}
        >
          <div
            className="h-full rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%`, backgroundColor: brand }}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div
          key={currentStep}
          className="quiz-step-panel"
          data-direction={direction}
        >
          {currentStep === 1 ? (
            <StepService
              brand={brand}
              services={config.services}
              selected={selectedService}
              onSelect={(id) => {
                setSelectedService(id);
                setError(null);
              }}
            />
          ) : null}

          {currentStep === 2 ? (
            <StepVolumeOptions
              brand={brand}
              config={config}
              volume={volume}
              onVolumeChange={setVolume}
              selectedOptions={selectedOptions}
              onToggleOption={toggleOption}
            />
          ) : null}

          {currentStep === 3 ? (
            <StepLead
              brand={brand}
              estimate={estimate}
              leadForm={leadForm}
              onLeadChange={setLeadForm}
              submitting={submitting}
              done={done}
              whatsappUrl={whatsappUrl}
              onSubmit={submitLead}
            />
          ) : null}
        </div>

        {error ? (
          <p className="mt-4 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {!done ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={goBack}
            disabled={currentStep === 1 || submitting}
            className={cn(
              "min-w-[7.5rem]",
              currentStep === 1 && "invisible pointer-events-none"
            )}
          >
            <ArrowLeft className="h-4 w-4" />
            Назад
          </Button>

          {currentStep < 3 ? (
            <Button
              type="button"
              onClick={goNext}
              disabled={currentStep === 1 && !selectedService}
              className="min-w-[7.5rem] border-transparent text-white hover:opacity-90 disabled:opacity-40"
              style={{ backgroundColor: brand }}
            >
              Далее
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={submitLead}
              disabled={submitting}
              className="min-w-[7.5rem] border-transparent text-white hover:opacity-90"
              style={{ backgroundColor: brand }}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MessageCircle className="h-4 w-4" />
              )}
              Получить точную смету в WhatsApp
            </Button>
          )}
        </div>
      ) : null}
    </section>
  );
}

function StepService({
  brand,
  services,
  selected,
  onSelect,
}: {
  brand: string;
  services: ReturnType<typeof buildQuizConfig>["services"];
  selected: QuizServiceId | null;
  onSelect: (id: QuizServiceId) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">
          Тип объекта / услуги
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Выберите пакет — ориентировочная цена обновится сразу.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {services.map((service) => {
          const Icon = SERVICE_ICONS[service.icon];
          const active = selected === service.id;
          return (
            <button
              key={service.id}
              type="button"
              onClick={() => onSelect(service.id)}
              aria-pressed={active}
              className={cn(
                "flex h-full flex-col rounded-xl border p-4 text-left transition-all duration-300",
                active
                  ? "ring-2 ring-offset-0"
                  : "border-slate-200 bg-white hover:border-slate-300"
              )}
              style={
                active
                  ? {
                      borderColor: brand,
                      boxShadow: `0 0 0 2px ${brand}`,
                      backgroundColor: `${brand}0D`,
                    }
                  : undefined
              }
            >
              <span
                className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: active ? brand : "#f1f5f9",
                  color: active ? "#fff" : "#334155",
                }}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="font-semibold text-slate-900">{service.title}</span>
              <span className="mt-1 flex-1 text-sm text-slate-500">
                {service.description}
              </span>
              <span className="mt-3 text-base font-semibold tabular-nums text-slate-900">
                от {formatMoney(service.basePrice)}
              </span>
              {active ? (
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                  <Check className="h-3.5 w-3.5" style={{ color: brand }} />
                  Выбрано
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StepVolumeOptions({
  brand,
  config,
  volume,
  onVolumeChange,
  selectedOptions,
  onToggleOption,
}: {
  brand: string;
  config: ReturnType<typeof buildQuizConfig>;
  volume: number;
  onVolumeChange: (value: number) => void;
  selectedOptions: string[];
  onToggleOption: (id: string, checked: boolean) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">
          Объём работ и опции
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Двигайте ползунок и отмечайте дополнения — сумма пересчитается на лету.
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="quiz-volume">{config.volumeLabel}</Label>
          <span className="text-sm font-semibold tabular-nums text-slate-900">
            {volume} {config.volumeUnit}
          </span>
        </div>
        <input
          id="quiz-volume"
          type="range"
          min={config.volumeMin}
          max={config.volumeMax}
          step={1}
          value={volume}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-slate-900"
          style={{ accentColor: brand }}
        />
        <div className="flex justify-between text-xs text-slate-400">
          <span>
            {config.volumeMin} {config.volumeUnit}
          </span>
          <span>
            {config.volumeMax} {config.volumeUnit}
          </span>
        </div>
      </div>

      <ul className="grid gap-3">
        {config.addons.map((addon) => {
          const checked = selectedOptions.includes(addon.id);
          const priceLabel =
            addon.kind === "percent"
              ? `+${addon.value}%`
              : `+${formatMoney(addon.value)}`;
          return (
            <li key={addon.id}>
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-all duration-300",
                  checked ? "bg-slate-50" : "border-slate-200 bg-white"
                )}
                style={
                  checked
                    ? {
                        borderColor: brand,
                        boxShadow: `inset 0 0 0 1px ${brand}`,
                      }
                    : undefined
                }
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(state) =>
                    onToggleOption(addon.id, state === true)
                  }
                  className="mt-0.5"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">
                      {addon.title}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-slate-800">
                      {priceLabel}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm text-slate-500">
                    {addon.description}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StepLead({
  brand,
  estimate,
  leadForm,
  onLeadChange,
  submitting,
  done,
  whatsappUrl,
  onSubmit,
}: {
  brand: string;
  estimate: ReturnType<typeof calculateQuizEstimate>;
  leadForm: LeadForm;
  onLeadChange: (next: LeadForm) => void;
  submitting: boolean;
  done: boolean;
  whatsappUrl: string | null;
  onSubmit: () => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">
          Итоговый расчет и контакты
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Оставьте имя и WhatsApp — отправим детальную смету и зафиксируем заявку.
        </p>
      </div>

      <div
        className="rounded-xl px-5 py-6 text-center transition-all duration-300"
        style={{ backgroundColor: `${brand}12` }}
      >
        <p className="text-sm font-medium text-slate-600">Итоговая смета</p>
        <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-slate-900 sm:text-4xl">
          {formatMoney(estimate.total)}
        </p>
        <p className="mt-2 text-sm text-slate-600">
          {estimate.serviceTitle ?? "Услуга не выбрана"}
          {" · "}
          {estimate.volume} {estimate.volumeUnit}
        </p>
        {estimate.addonLines.length > 0 ? (
          <ul className="mx-auto mt-3 max-w-md space-y-1 text-left text-sm text-slate-600">
            {estimate.addonLines.map((line) => (
              <li key={line.id} className="flex justify-between gap-3">
                <span>{line.title}</span>
                <span className="tabular-nums">{formatMoney(line.amount)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {done ? (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900">
          <p className="font-medium">Заявка отправлена</p>
          <p>Откройте WhatsApp, чтобы получить точную смету у исполнителя.</p>
          {whatsappUrl ? (
            <Button asChild style={{ backgroundColor: brand }}>
              <a href={whatsappUrl} target="_blank" rel="noreferrer">
                <MessageCircle className="h-4 w-4" />
                Открыть WhatsApp
              </a>
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="quiz-lead-name">Ваше имя</Label>
            <Input
              id="quiz-lead-name"
              autoComplete="name"
              placeholder="Как к вам обращаться"
              value={leadForm.name}
              onChange={(e) =>
                onLeadChange({ ...leadForm, name: e.target.value })
              }
              disabled={submitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="quiz-lead-phone">Телефон (WhatsApp)</Label>
            <Input
              id="quiz-lead-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+7 700 000 00 00"
              value={leadForm.phone}
              onChange={(e) =>
                onLeadChange({ ...leadForm, phone: e.target.value })
              }
              disabled={submitting}
            />
          </div>
          <Button
            type="button"
            className="w-full border-transparent text-white hover:opacity-90"
            style={{ backgroundColor: brand }}
            onClick={onSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MessageCircle className="h-4 w-4" />
            )}
            Получить точную смету в WhatsApp
          </Button>
        </div>
      )}
    </div>
  );
}

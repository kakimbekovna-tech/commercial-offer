"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type SettingsFormValues = {
  companyName: string;
  phone: string;
  whatsapp: string;
  telegramUsername: string;
  telegramChatId: string;
  brandColor: string;
  logoUrl: string;
  requisites: string;
};

const COLOR_PRESETS = ["#0F172A", "#14532D", "#1E3A8A", "#7C2D12", "#334155"];

type Props = {
  defaults: SettingsFormValues;
};

export function SettingsForm({ defaults }: Props) {
  const router = useRouter();
  const form = useForm<SettingsFormValues>({ defaultValues: defaults });
  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingExtra, setSavingExtra] = useState(false);
  const [testing, setTesting] = useState(false);

  function showToast(type: "ok" | "err", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }

  async function saveProfile() {
    setSavingProfile(true);
    try {
      const values = form.getValues();
      const name = values.companyName.trim();
      if (!name) {
        throw new Error("Укажите имя или название компании");
      }

      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          telegramChatId: values.telegramChatId,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Ошибка сохранения профиля");
      showToast("ok", "Профиль сохранён");
      router.refresh();
    } catch (err) {
      showToast(
        "err",
        err instanceof Error ? err.message : "Не удалось сохранить"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveExtra(values: SettingsFormValues) {
    setSavingExtra(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: values.companyName,
          phone: values.phone,
          whatsapp: values.whatsapp,
          telegramUsername: values.telegramUsername,
          telegramChatId: values.telegramChatId || null,
          brandColor: values.brandColor,
          logoUrl: values.logoUrl || null,
          requisites: values.requisites,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Ошибка сохранения");
      showToast("ok", "Данные компании сохранены");
      router.refresh();
    } catch (err) {
      showToast(
        "err",
        err instanceof Error ? err.message : "Не удалось сохранить"
      );
    } finally {
      setSavingExtra(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    try {
      // Persist chat id first so the server reads the saved value
      const chatId = form.getValues("telegramChatId").trim();
      const name = form.getValues("companyName").trim();
      if (!chatId) {
        throw new Error(
          "Укажите Telegram Chat ID и нажмите «Сохранить», затем повторите тест"
        );
      }
      if (!name) {
        throw new Error("Укажите имя или название компании");
      }

      const saveRes = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, telegramChatId: chatId }),
      });
      const saveJson = await saveRes.json();
      if (!saveJson.ok) {
        throw new Error(saveJson.error || "Не удалось сохранить Chat ID");
      }

      const res = await fetch("/api/user/test-notification", {
        method: "POST",
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Ошибка отправки");
      if (json.data?.skipped) {
        showToast("err", json.data.message || "Уведомление пропущено");
      } else {
        showToast("ok", json.data?.message || "Тестовое сообщение отправлено");
      }
      router.refresh();
    } catch (err) {
      showToast(
        "err",
        err instanceof Error ? err.message : "Не удалось отправить"
      );
    } finally {
      setTesting(false);
    }
  }

  const brandColor = form.watch("brandColor");

  return (
    <div className="space-y-8">
      {toast ? (
        <div
          className={cn(
            "rounded-lg border px-4 py-3 text-sm",
            toast.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          )}
        >
          {toast.text}
        </div>
      ) : null}

      {/* Profile + Telegram — TZ fields */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
          Профиль и Telegram
        </h2>

        <div className="space-y-2">
          <Label htmlFor="companyName">Имя / Компания</Label>
          <Input
            id="companyName"
            placeholder="Студия ANARA"
            {...form.register("companyName")}
          />
        </div>

        <ol className="space-y-2 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <li>
            <span className="font-medium text-slate-900">1.</span> Откройте{" "}
            <span className="font-mono">@userinfobot</span> в Telegram и нажмите
            Start — бот пришлёт ваш числовой Chat ID.
          </li>
          <li>
            <span className="font-medium text-slate-900">2.</span> Найдите бота
            сервиса и нажмите{" "}
            <span className="font-mono">/start</span>, иначе Telegram не
            доставит уведомления.
          </li>
          <li>
            <span className="font-medium text-slate-900">3.</span> Вставьте Chat
            ID ниже, сохраните и отправьте тест.
          </li>
        </ol>

        <div className="space-y-2">
          <Label htmlFor="telegramChatId">Telegram Chat ID</Label>
          <Input
            id="telegramChatId"
            placeholder="например 123456789"
            inputMode="numeric"
            {...form.register("telegramChatId")}
          />
          <p className="text-xs text-slate-500">
            Пустое значение сбросит привязку (в базе сохранится null).
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            type="button"
            className="min-h-11"
            disabled={savingProfile}
            onClick={() => void saveProfile()}
          >
            {savingProfile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            Сохранить
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={testing}
            onClick={() => void sendTest()}
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Отправить тестовое уведомление
          </Button>
        </div>
      </section>

      {/* Extra company branding — existing product fields */}
      <form
        onSubmit={form.handleSubmit(saveExtra)}
        className="space-y-8"
      >
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            Контакты на публичном КП
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">Телефон</Label>
              <Input id="phone" {...form.register("phone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsapp">WhatsApp</Label>
              <Input
                id="whatsapp"
                placeholder="+77001234567"
                {...form.register("whatsapp")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="telegramUsername">Telegram username</Label>
              <Input
                id="telegramUsername"
                placeholder="username без @"
                {...form.register("telegramUsername")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="logoUrl">Логотип (URL)</Label>
              <Input
                id="logoUrl"
                placeholder="https://..."
                {...form.register("logoUrl")}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="requisites">Реквизиты</Label>
              <Textarea
                id="requisites"
                className="min-h-[100px]"
                {...form.register("requisites")}
              />
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            Цвет бренда
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <Input
              type="color"
              className="h-10 w-14 cursor-pointer p-1"
              {...form.register("brandColor")}
            />
            <Input
              className="w-32 font-mono text-sm"
              value={brandColor}
              onChange={(e) =>
                form.setValue("brandColor", e.target.value, {
                  shouldDirty: true,
                })
              }
            />
            <div className="flex gap-2">
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  title={color}
                  className={cn(
                    "h-10 w-10 rounded-md border border-slate-200",
                    brandColor === color &&
                      "ring-2 ring-slate-900 ring-offset-2"
                  )}
                  style={{ backgroundColor: color }}
                  onClick={() =>
                    form.setValue("brandColor", color, { shouldDirty: true })
                  }
                />
              ))}
            </div>
          </div>
        </section>

        <Button type="submit" className="min-h-11" disabled={savingExtra}>
          {savingExtra ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Сохранить контакты и оформление
        </Button>
      </form>
    </div>
  );
}

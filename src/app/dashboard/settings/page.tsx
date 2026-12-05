import { requireUser } from "@/lib/auth";
import { SettingsForm } from "@/components/dashboard/SettingsForm";

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Настройки профиля
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Привяжите Telegram для мгновенных уведомлений о просмотрах и
          согласованиях КП. Контакты и бренд показываются на публичной странице.
        </p>
      </div>
      <SettingsForm
        defaults={{
          companyName: user.companyName ?? "",
          phone: user.phone ?? "",
          whatsapp: user.whatsapp ?? "",
          telegramUsername: user.telegramUsername ?? "",
          telegramChatId: user.telegramChatId ?? "",
          brandColor: user.brandColor || "#0F172A",
          logoUrl: user.logoUrl ?? "",
          requisites: user.requisites ?? "",
        }}
      />
    </div>
  );
}

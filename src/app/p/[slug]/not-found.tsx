import Link from "next/link";

export default function ProposalNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <h1 className="text-2xl font-semibold text-slate-900">
        Коммерческое предложение не найдено
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        Ссылка могла устареть или быть скопирована с ошибкой. Попросите
        отправителя прислать КП ещё раз.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white"
      >
        На главную
      </Link>
    </main>
  );
}

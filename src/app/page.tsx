import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DemoLoginButton } from "@/components/home/DemoLoginButton";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/calculations";
import { getCurrentUser, getDemoEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  let samples: Array<{
    slug: string;
    title: string;
    clientName: string;
    totalAmount: number;
    status: string;
  }> = [];
  try {
    const ownerId =
      user?.id ??
      (
        await prisma.user.findUnique({
          where: { email: getDemoEmail() },
          select: { id: true },
        })
      )?.id;

    if (ownerId) {
      samples = await prisma.proposal.findMany({
        where: { userId: ownerId },
        orderBy: { createdAt: "desc" },
        take: 2,
        select: {
          slug: true,
          title: true,
          clientName: true,
          totalAmount: true,
          status: true,
        },
      });
    }
  } catch {
    samples = [];
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-50">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(15,23,42,0.06),_transparent_55%),linear-gradient(to_bottom,#f8fafc,#eef2f7)]"
      />
      <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.18em] text-slate-500 uppercase">
            КП-за-Минуту
          </p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            Коммерческое предложение, которое само сообщает о просмотре
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-600">
            Соберите смету, отправьте короткую ссылку клиенту и получите
            мгновенное уведомление в Telegram, когда он откроет КП или согласует
            условия.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex h-12 items-center justify-center rounded-lg bg-slate-900 px-6 text-base font-medium text-white transition hover:bg-slate-800"
              >
                Перейти в кабинет
              </Link>
            ) : (
              <DemoLoginButton />
            )}
            {samples[0] ? (
              <Link
                href={`/p/${samples[0].slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white/80 px-5 text-sm font-medium text-slate-800 backdrop-blur transition hover:bg-white"
              >
                Смотреть пример КП
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </Link>
            ) : (
              <a
                href="#examples"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-slate-200 bg-white/80 px-5 text-sm font-medium text-slate-800 backdrop-blur transition hover:bg-white"
              >
                Смотреть примеры КП
              </a>
            )}
          </div>
        </div>

        <section id="examples" className="mt-16 max-w-2xl scroll-mt-8">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-sm font-medium tracking-wide text-slate-500 uppercase">
              Примеры глазами клиента
            </h2>
            {samples.length > 1 ? (
              <p className="text-xs text-slate-400">ещё {samples.length - 1} ниже</p>
            ) : null}
          </div>
          <ul className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white/70 shadow-sm backdrop-blur">
            {samples.length === 0 ? (
              <li className="px-4 py-5 text-sm text-slate-500">
                Пока нет демо-КП. Запустите{" "}
                <code className="rounded bg-slate-100 px-1">npm run db:seed</code>
                .
              </li>
            ) : (
              samples.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/p/${item.slug}`}
                    className="group flex items-start justify-between gap-4 px-4 py-5 transition hover:bg-white"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <div>
                      <p className="font-medium text-slate-900 group-hover:underline">
                        {item.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {item.clientName} · {formatMoney(item.totalAmount)}
                      </p>
                    </div>
                    <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-slate-900" />
                  </Link>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </main>
  );
}

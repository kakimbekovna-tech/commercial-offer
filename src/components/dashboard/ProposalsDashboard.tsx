"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ExternalLink,
  Pencil,
  Share2,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { ShareProposalDialog } from "@/components/dashboard/ShareProposalDialog";
import { DuplicateProposalButton } from "@/components/dashboard/DuplicateProposalButton";
import { formatMoney } from "@/lib/calculations";
import { formatDuration } from "@/lib/url";
import { ProposalStatus, PROPOSAL_STATUS_LABELS } from "@/lib/types";
import { cn } from "@/lib/utils";

export type DashboardProposal = {
  id: string;
  slug: string;
  clientName: string;
  title: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  viewsCount: number;
  viewsDurationSec: number;
};

const FILTERS: Array<{ id: string; label: string; status?: string }> = [
  { id: "all", label: "Все" },
  { id: "DRAFT", label: "Черновики", status: ProposalStatus.DRAFT },
  { id: "SENT", label: "Отправлено", status: ProposalStatus.SENT },
  { id: "VIEWED", label: "Просмотрено", status: ProposalStatus.VIEWED },
  { id: "APPROVED", label: "Согласовано", status: ProposalStatus.APPROVED },
  { id: "EXPIRED", label: "Истекло", status: ProposalStatus.EXPIRED },
];

type Props = {
  proposals: DashboardProposal[];
  whatsapp?: string | null;
};

export function ProposalsDashboard({ proposals, whatsapp }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const createdSlug = searchParams.get("created");

  const [filter, setFilter] = useState("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [share, setShare] = useState<DashboardProposal | null>(() => {
    if (!createdSlug) return null;
    return proposals.find((p) => p.slug === createdSlug) ?? null;
  });

  const filtered = useMemo(() => {
    if (filter === "all") return proposals;
    return proposals.filter((p) => p.status === filter);
  }, [filter, proposals]);

  const metrics = useMemo(() => {
    const total = proposals.length;
    const viewed = proposals.filter(
      (p) =>
        p.status === ProposalStatus.VIEWED ||
        p.status === ProposalStatus.APPROVED ||
        p.viewsCount > 0
    ).length;
    const approved = proposals.filter(
      (p) => p.status === ProposalStatus.APPROVED
    );
    const approvedSum = approved.reduce((s, p) => s + p.totalAmount, 0);
    return {
      total,
      viewed,
      approved: approved.length,
      approvedSum,
    };
  }, [proposals]);

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Удалить КП «${title}»? Это действие нельзя отменить.`)) {
      return;
    }
    setDeletingId(id);
    try {
      const res = await fetch(`/api/proposals/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Ошибка удаления");
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Не удалось удалить");
    } finally {
      setDeletingId(null);
    }
  }

  function closeShare(open: boolean) {
    if (!open) {
      setShare(null);
      if (createdSlug) {
        router.replace("/dashboard");
      }
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Мои коммерческие предложения
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Создавайте, отправляйте и отслеживайте просмотры в реальном времени.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/proposals/new">Создать КП</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Всего КП", value: String(metrics.total) },
          { label: "Просмотрено", value: String(metrics.viewed) },
          { label: "Согласовано", value: String(metrics.approved) },
          {
            label: "Сумма согласованных",
            value: formatMoney(metrics.approvedSum),
          },
        ].map((m) => (
          <div
            key={m.label}
            className="rounded-xl border border-slate-200 bg-white px-4 py-4"
          >
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              {m.label}
            </p>
            <p className="mt-2 break-words text-xl font-semibold tabular-nums text-slate-900">
              {m.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn(
              "min-h-10 rounded-md px-3 py-2 text-sm transition",
              filter === f.id
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm text-slate-500">
              Пока нет КП в этом фильтре.
            </p>
            <Button asChild className="mt-4" variant="outline">
              <Link href="/dashboard/proposals/new">Создать первое КП</Link>
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium text-slate-900">
                      {p.title}
                    </p>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {p.clientName} · {formatMoney(p.totalAmount)}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Просмотры: {p.viewsCount}
                    {p.viewsCount > 0
                      ? ` · ${formatDuration(p.viewsDurationSec)}`
                      : ""}
                    {p.status === ProposalStatus.VIEWED
                      ? ` · ${PROPOSAL_STATUS_LABELS.VIEWED}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShare(p)}
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Поделиться
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Как клиент
                    </a>
                  </Button>
                  <DuplicateProposalButton proposalId={p.id} />
                  {p.status !== ProposalStatus.APPROVED &&
                  p.status !== ProposalStatus.EXPIRED ? (
                    <>
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/dashboard/proposals/${p.id}/edit`}>
                          <Pencil className="h-3.5 w-3.5" />
                          Редактировать
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        disabled={deletingId === p.id}
                        onClick={() => handleDelete(p.id, p.title)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Удалить
                      </Button>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {share ? (
        <ShareProposalDialog
          open={!!share}
          onOpenChange={closeShare}
          slug={share.slug}
          clientName={share.clientName}
          title={share.title}
          whatsapp={whatsapp}
        />
      ) : null}
    </div>
  );
}

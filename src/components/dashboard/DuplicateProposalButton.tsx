"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  proposalId: string;
  size?: "default" | "sm" | "lg" | "icon";
  variant?:
    | "default"
    | "destructive"
    | "outline"
    | "secondary"
    | "ghost"
    | "link";
  className?: string;
  label?: string;
};

export function DuplicateProposalButton({
  proposalId,
  size = "sm",
  variant = "ghost",
  className,
  label = "Дублировать",
}: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch(`/api/proposals/${proposalId}/duplicate`, {
        method: "POST",
      });
      const json = await res.json();
      if (!json.ok || !json.data?.id) {
        throw new Error(json.error || "Не удалось дублировать");
      }
      router.push(`/dashboard/proposals/${json.data.id}/edit`);
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Не удалось дублировать");
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={cn(className)}
      disabled={pending}
      onClick={() => void handleClick()}
    >
      {pending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {label}
    </Button>
  );
}

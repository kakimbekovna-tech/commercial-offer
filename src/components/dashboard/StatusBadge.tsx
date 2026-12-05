import { Badge } from "@/components/ui/badge";
import {
  PROPOSAL_STATUS_LABELS,
  type ProposalStatus,
} from "@/lib/types";

const variantByStatus: Record<
  ProposalStatus,
  "secondary" | "info" | "warning" | "success" | "outline"
> = {
  DRAFT: "secondary",
  SENT: "info",
  VIEWED: "warning",
  APPROVED: "success",
  EXPIRED: "outline",
};

export function StatusBadge({ status }: { status: string }) {
  const key = status as ProposalStatus;
  const label = PROPOSAL_STATUS_LABELS[key] ?? status;
  const variant = variantByStatus[key] ?? "outline";
  return <Badge variant={variant}>{label}</Badge>;
}

import { ProposalForm } from "@/components/dashboard/ProposalForm";
import { ProposalStatus } from "@/lib/types";

export default function NewProposalPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Новое коммерческое предложение
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Заполните смету — итог пересчитается автоматически.
        </p>
      </div>
      <ProposalForm
        mode="create"
        defaultValues={{
          status: ProposalStatus.SENT,
          prepaymentPercent: 50,
        }}
      />
    </div>
  );
}

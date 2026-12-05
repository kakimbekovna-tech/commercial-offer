"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { calculateProposal, formatMoney } from "@/lib/calculations";
import { DiscountType, ProposalStatus } from "@/lib/types";

const numberFromInput = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? 0 : Number(v)),
  z.number()
);

const formItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Укажите название"),
  description: z.string().optional(),
  quantity: numberFromInput.pipe(z.number().positive()),
  unit: z.string().min(1),
  price: numberFromInput.pipe(z.number().min(0)),
  isOptional: z.boolean(),
  isSelected: z.boolean(),
});

const formSchema = z.object({
  clientName: z.string().min(1, "Укажите клиента"),
  title: z.string().min(1, "Укажите название проекта"),
  status: z.enum([ProposalStatus.DRAFT, ProposalStatus.SENT]),
  validUntil: z.string().optional(),
  discountAmount: numberFromInput.pipe(z.number().min(0)),
  discountType: z.enum([DiscountType.FIXED, DiscountType.PERCENT]),
  prepaymentPercent: numberFromInput.pipe(z.number().int().min(0).max(100)),
  termsText: z.string().optional(),
  items: z.array(formItemSchema).min(1, "Добавьте хотя бы одну позицию"),
});

export type ProposalFormValues = z.infer<typeof formSchema>;

type ProposalFormProps = {
  mode: "create" | "edit";
  proposalId?: string;
  defaultValues?: Partial<ProposalFormValues>;
};

const emptyItem = (): ProposalFormValues["items"][number] => ({
  title: "",
  description: "",
  quantity: 1,
  unit: "шт.",
  price: 0,
  isOptional: false,
  isSelected: true,
});

export function ProposalForm({
  mode,
  proposalId,
  defaultValues,
}: ProposalFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<ProposalFormValues>({
    resolver: zodResolver(formSchema) as Resolver<ProposalFormValues>,
    defaultValues: {
      clientName: "",
      title: "",
      status: ProposalStatus.DRAFT,
      validUntil: "",
      discountAmount: 0,
      discountType: DiscountType.FIXED,
      prepaymentPercent: 50,
      termsText: "",
      items: [emptyItem()],
      ...defaultValues,
    },
  });

  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const watched = form.watch();

  const totals = useMemo(
    () =>
      calculateProposal({
        items: watched.items ?? [],
        discountType: watched.discountType,
        discountAmount: Number(watched.discountAmount) || 0,
        prepaymentPercent: Number(watched.prepaymentPercent) || 0,
      }),
    [watched]
  );

  async function onSubmit(values: ProposalFormValues) {
    setServerError(null);
    const payload = {
      ...values,
      validUntil: values.validUntil
        ? new Date(`${values.validUntil}T23:59:59`)
        : null,
      termsText: values.termsText || null,
      items: values.items.map((item, index) => ({
        ...item,
        description: item.description || null,
        sortOrder: index,
        isSelected: item.isOptional ? item.isSelected : true,
      })),
    };

    try {
      const res = await fetch(
        mode === "create"
          ? "/api/proposals"
          : `/api/proposals/${proposalId}`,
        {
          method: mode === "create" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Не удалось сохранить КП");
      }

      if (mode === "create") {
        router.push(`/dashboard?created=${json.data.slug}`);
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Ошибка сохранения");
    }
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]"
    >
      <div className="space-y-8">
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            Основное
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="clientName">Клиент</Label>
              <Input id="clientName" {...form.register("clientName")} />
              {form.formState.errors.clientName ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.clientName.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="title">Название проекта</Label>
              <Input id="title" {...form.register("title")} />
              {form.formState.errors.title ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.title.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="validUntil">Срок действия</Label>
              <Input
                id="validUntil"
                type="date"
                {...form.register("validUntil")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Статус</Label>
              <select
                id="status"
                className="flex h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                {...form.register("status")}
              >
                <option value={ProposalStatus.DRAFT}>Черновик</option>
                <option value={ProposalStatus.SENT}>Отправлено</option>
              </select>
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              Позиции сметы
            </h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => append(emptyItem())}
            >
              <Plus className="h-4 w-4" />
              Добавить
            </Button>
          </div>

          <div className="space-y-4">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="space-y-3 rounded-lg border border-slate-100 bg-slate-50/60 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">
                    Позиция {index + 1}
                  </p>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={index === fields.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      disabled={fields.length <= 1}
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label>Наименование</Label>
                    <Input {...form.register(`items.${index}.title`)} />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label>Описание</Label>
                    <Input {...form.register(`items.${index}.description`)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Кол-во</Label>
                    <Input
                      type="number"
                      step="any"
                      {...form.register(`items.${index}.quantity`)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Ед.</Label>
                    <Input {...form.register(`items.${index}.unit`)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Цена за ед.</Label>
                    <Input
                      type="number"
                      step="any"
                      {...form.register(`items.${index}.price`)}
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <Checkbox
                        checked={watched.items?.[index]?.isOptional ?? false}
                        onCheckedChange={(checked) =>
                          form.setValue(
                            `items.${index}.isOptional`,
                            checked === true,
                            { shouldDirty: true }
                          )
                        }
                      />
                      Опция (клиент выбирает сам)
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {form.formState.errors.items?.root ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.items.root.message}
            </p>
          ) : null}
        </section>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            Скидка, предоплата и условия
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Тип скидки</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                {...form.register("discountType")}
              >
                <option value={DiscountType.FIXED}>Фиксированная</option>
                <option value={DiscountType.PERCENT}>Процент</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>
                Скидка
                {watched.discountType === DiscountType.PERCENT ? " (%)" : " (₸)"}
              </Label>
              <Input
                type="number"
                step="any"
                {...form.register("discountAmount")}
              />
            </div>
            <div className="space-y-2">
              <Label>Предоплата (%)</Label>
              <Input
                type="number"
                {...form.register("prepaymentPercent")}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="termsText">Условия работы и гарантии</Label>
            <Textarea
              id="termsText"
              className="min-h-[120px]"
              {...form.register("termsText")}
            />
          </div>
        </section>

        {serverError ? (
          <p className="text-sm text-destructive">{serverError}</p>
        ) : null}

        <div className="flex flex-wrap gap-3 lg:hidden">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            {mode === "create" ? "Создать КП" : "Сохранить изменения"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Отмена
          </Button>
        </div>
      </div>

      <aside className="order-first sticky top-16 z-10 self-start lg:order-none lg:top-20">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">Итоги</h3>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-3 text-slate-600">
              <span>Без скидки</span>
              <span className="tabular-nums">{formatMoney(totals.subtotal)}</span>
            </div>
            <div className="flex justify-between gap-3 text-slate-600">
              <span>Скидка</span>
              <span className="tabular-nums">
                −{formatMoney(totals.discountValue)}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between gap-3 text-base font-semibold text-slate-900">
              <span>Итого</span>
              <span className="tabular-nums">{formatMoney(totals.total)}</span>
            </div>
            <div className="flex justify-between gap-3 text-slate-600">
              <span>Предоплата</span>
              <span className="tabular-nums">
                {formatMoney(totals.prepaymentAmount)}
              </span>
            </div>
            <div className="flex justify-between gap-3 text-slate-600">
              <span>Остаток</span>
              <span className="tabular-nums">
                {formatMoney(totals.remainingAmount)}
              </span>
            </div>
          </div>
          <div className="mt-5 hidden space-y-2 lg:block">
            <Button
              type="submit"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {mode === "create" ? "Создать КП" : "Сохранить"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => router.back()}
            >
              Отмена
            </Button>
          </div>
        </div>
      </aside>
    </form>
  );
}

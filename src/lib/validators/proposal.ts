import { z } from "zod";
import { DiscountType, ProposalStatus } from "@/lib/types";

export const proposalItemInputSchema = z.object({
  id: z.string().cuid().optional(),
  title: z.string().trim().min(1, "Название позиции обязательно"),
  description: z.string().trim().optional().nullable(),
  quantity: z.coerce.number().positive("Количество должно быть > 0"),
  unit: z.string().trim().min(1).default("шт."),
  price: z.coerce.number().min(0, "Цена не может быть отрицательной"),
  isOptional: z.boolean().default(false),
  isSelected: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

export const createProposalSchema = z.object({
  clientName: z.string().trim().min(1, "Имя клиента обязательно"),
  title: z.string().trim().min(1, "Название КП обязательно"),
  // Writers may only set draft/sent. VIEWED / APPROVED / EXPIRED are system-owned.
  status: z
    .enum([ProposalStatus.DRAFT, ProposalStatus.SENT])
    .default(ProposalStatus.DRAFT),
  validUntil: z.coerce.date().optional().nullable(),
  discountAmount: z.coerce.number().min(0).default(0),
  discountType: z
    .enum([DiscountType.FIXED, DiscountType.PERCENT, "fixed", "percent"])
    .default(DiscountType.FIXED),
  prepaymentPercent: z.coerce.number().int().min(0).max(100).default(50),
  termsText: z.string().trim().optional().nullable(),
  items: z
    .array(proposalItemInputSchema)
    .min(1, "Добавьте хотя бы одну позицию"),
});

export const updateProposalSchema = createProposalSchema.partial().extend({
  items: z.array(proposalItemInputSchema).min(1).optional(),
});

export const trackEventSchema = z.object({
  event: z.enum(["OPEN", "HEARTBEAT"]),
  viewId: z.string().cuid().optional(),
});

function phoneDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export const approveProposalSchema = z.object({
  selectedItemIds: z.array(z.string().cuid()).default([]),
  urgency: z.enum(["standard", "rush", "flexible"]).default("standard"),
  contactName: z
    .string()
    .trim()
    .min(2, "Укажите имя")
    .max(120, "Слишком длинное имя"),
  contactPhone: z
    .string()
    .trim()
    .min(5, "Укажите телефон")
    .max(40, "Слишком длинный телефон")
    .refine((value) => phoneDigits(value).length >= 10, {
      message: "Введите номер полностью (минимум 10 цифр)",
    }),
});

export const quizLeadSchema = z.object({
  contactName: z
    .string()
    .trim()
    .min(2, "Укажите имя")
    .max(120, "Слишком длинное имя"),
  contactPhone: z
    .string()
    .trim()
    .min(5, "Укажите телефон")
    .max(40, "Слишком длинный телефон")
    .refine((value) => phoneDigits(value).length >= 10, {
      message: "Введите номер полностью (минимум 10 цифр)",
    }),
  serviceId: z.enum(["standard", "turnkey", "custom"]),
  volume: z.coerce.number().positive().max(10_000),
  /** Addon ids from the quiz (`rush`, `item:…`, etc.). Used for server-side estimate. */
  selectedOptionIds: z
    .array(z.string().trim().min(1).max(80))
    .max(20)
    .default([]),
});

export const updateSettingsSchema = z.object({
  companyName: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  telegramUsername: z.string().trim().optional().nullable(),
  telegramChatId: z.string().trim().optional().nullable(),
  brandColor: z
    .string()
    .regex(/^#([0-9A-Fa-f]{6})$/, "Цвет в формате #RRGGBB")
    .optional(),
  logoUrl: z.string().trim().url().optional().nullable().or(z.literal("")),
  whatsapp: z.string().trim().optional().nullable(),
  requisites: z.string().trim().optional().nullable(),
});

export type CreateProposalInput = z.infer<typeof createProposalSchema>;
export type UpdateProposalInput = z.infer<typeof updateProposalSchema>;

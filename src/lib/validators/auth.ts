import { z } from "zod";

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Укажите корректный email")
    .max(190),
  password: z
    .string()
    .min(8, "Пароль не короче 8 символов")
    .max(128, "Пароль слишком длинный"),
  name: z
    .string()
    .trim()
    .min(1, "Укажите имя или название компании")
    .max(120),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Укажите корректный email"),
  password: z.string().min(1, "Введите пароль"),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Укажите имя или название компании")
    .max(120)
    .optional(),
  telegramChatId: z
    .string()
    .trim()
    .max(64)
    .optional()
    .nullable()
    .or(z.literal("")),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

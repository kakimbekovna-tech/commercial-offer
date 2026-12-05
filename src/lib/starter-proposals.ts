import { prisma } from "@/lib/prisma";
import { generateUniqueSlug } from "@/lib/proposals";
import { ProposalStatus } from "@/lib/types";

/** 1–2 sample КП for a freshly registered tenant. */
export async function seedStarterProposals(userId: string) {
  const slug1 = await generateUniqueSlug();
  const slug2 = await generateUniqueSlug();

  await prisma.proposal.create({
    data: {
      slug: slug1,
      userId,
      clientName: "ТОО «Пример Клиент»",
      title: "Пример: автоматизация заявок",
      status: ProposalStatus.DRAFT,
      discountAmount: 0,
      discountType: "FIXED",
      prepaymentPercent: 50,
      termsText: "Это демо-КП. Отредактируйте или удалите его.",
      totalAmount: 300000,
      items: {
        create: [
          {
            title: "Аудит процессов",
            description: "Стартовая позиция-пример",
            quantity: 1,
            unit: "этап",
            price: 150000,
            isOptional: false,
            isSelected: true,
            sortOrder: 0,
          },
          {
            title: "Настройка уведомлений",
            description: "Опциональная позиция",
            quantity: 1,
            unit: "мес.",
            price: 150000,
            isOptional: true,
            isSelected: true,
            sortOrder: 1,
          },
        ],
      },
    },
  });

  await prisma.proposal.create({
    data: {
      slug: slug2,
      userId,
      clientName: "ИП Пример",
      title: "Пример: лендинг под ключ",
      status: ProposalStatus.DRAFT,
      discountAmount: 20000,
      discountType: "FIXED",
      prepaymentPercent: 40,
      termsText: "Черновик для знакомства с кабинетом.",
      totalAmount: 280000,
      items: {
        create: [
          {
            title: "Дизайн",
            quantity: 1,
            unit: "шт.",
            price: 120000,
            isOptional: false,
            isSelected: true,
            sortOrder: 0,
          },
          {
            title: "Вёрстка и запуск",
            quantity: 1,
            unit: "шт.",
            price: 180000,
            isOptional: false,
            isSelected: true,
            sortOrder: 1,
          },
          {
            title: "Копирайтинг блоков",
            description: "Тексты под конверсию",
            quantity: 1,
            unit: "пакет",
            price: 40000,
            isOptional: true,
            isSelected: false,
            sortOrder: 2,
          },
          {
            title: "Настройка аналитики",
            description: "Метрика + цели",
            quantity: 1,
            unit: "пакет",
            price: 25000,
            isOptional: true,
            isSelected: false,
            sortOrder: 3,
          },
        ],
      },
    },
  });
}

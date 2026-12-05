import { PrismaClient } from "@prisma/client";
import { customAlphabet } from "nanoid";

const prisma = new PrismaClient();
const nanoid = customAlphabet("abcdefghijklmnopqrstuvwxyz0123456789", 8);

const ProposalStatus = {
  DRAFT: "DRAFT",
  SENT: "SENT",
} as const;

async function main() {
  await prisma.proposalView.deleteMany();
  await prisma.proposalItem.deleteMany();
  await prisma.proposal.deleteMany();
  await prisma.user.deleteMany();

  const demoUser = await prisma.user.create({
    data: {
      email: "demo@kp-za-minutu.local",
      companyName: "Студия ANARA",
      phone: "+7 700 000 00 00",
      telegramUsername: "anara_studio",
      telegramChatId: null,
      brandColor: "#0F172A",
      logoUrl: null,
      whatsapp: "+77000000000",
      requisites: "ИП ANARA\nБИН 000000000000\nг. Алматы",
    },
  });

  const slug1 = nanoid();
  const proposal1 = await prisma.proposal.create({
    data: {
      slug: slug1,
      userId: demoUser.id,
      clientName: "Айгерим Нурланова",
      title: "Разработка лендинга для онлайн-школы",
      status: ProposalStatus.SENT,
      validUntil: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      discountAmount: 50000,
      discountType: "FIXED",
      prepaymentPercent: 50,
      termsText:
        "Срок реализации — 3 недели с момента предоплаты.\n2 раунда правок включены.\nГарантия поддержки 30 дней после сдачи.",
      totalAmount: 450000,
      items: {
        create: [
          {
            title: "Дизайн лендинга (Figma)",
            description: "До 5 экранов, адаптив, UI-kit",
            quantity: 1,
            unit: "проект",
            price: 200000,
            isOptional: false,
            isSelected: true,
            sortOrder: 0,
          },
          {
            title: "Вёрстка и интеграция",
            description: "Next.js + CMS, формы, аналитика",
            quantity: 1,
            unit: "проект",
            price: 250000,
            isOptional: false,
            isSelected: true,
            sortOrder: 1,
          },
          {
            title: "Копирайтинг блоков",
            description: "Тексты под конверсию, до 8 блоков",
            quantity: 1,
            unit: "пакет",
            price: 50000,
            isOptional: true,
            isSelected: true,
            sortOrder: 2,
          },
        ],
      },
    },
  });

  const slug2 = nanoid();
  const proposal2 = await prisma.proposal.create({
    data: {
      slug: slug2,
      userId: demoUser.id,
      clientName: "ТОО «Алтын Сервис»",
      title: "Автоматизация обработки заявок",
      status: ProposalStatus.DRAFT,
      validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      discountAmount: 10,
      discountType: "PERCENT",
      prepaymentPercent: 40,
      termsText:
        "Оплата по договору.\nЭтапы: аудит → MVP → внедрение.\nГарантия на доработки в течение 14 дней.",
      totalAmount: 720000,
      items: {
        create: [
          {
            title: "Аудит процессов",
            description: "Интервью + карта текущего flow",
            quantity: 1,
            unit: "этап",
            price: 150000,
            isOptional: false,
            isSelected: true,
            sortOrder: 0,
          },
          {
            title: "Настройка CRM и ботов",
            description: "Интеграция Telegram + WhatsApp",
            quantity: 1,
            unit: "этап",
            price: 400000,
            isOptional: false,
            isSelected: true,
            sortOrder: 1,
          },
          {
            title: "Обучение команды",
            description: "2 онлайн-сессии по 1.5 часа",
            quantity: 2,
            unit: "сессия",
            price: 75000,
            isOptional: true,
            isSelected: false,
            sortOrder: 2,
          },
          {
            title: "Поддержка 1 месяц",
            description: "Приоритетные правки и консультации",
            quantity: 1,
            unit: "мес.",
            price: 100000,
            isOptional: true,
            isSelected: true,
            sortOrder: 3,
          },
        ],
      },
    },
  });

  console.log("✅ Seed complete");
  console.log(`   Demo user: ${demoUser.email} (id: ${demoUser.id})`);
  console.log(`   Proposal 1: /p/${proposal1.slug} — ${proposal1.title}`);
  console.log(`   Proposal 2: /p/${proposal2.slug} — ${proposal2.title}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

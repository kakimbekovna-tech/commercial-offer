import { formatMoney, lineTotal, roundMoney } from "@/lib/calculations";

type QuizSourceItem = {
  id: string;
  title: string;
  description: string | null;
  quantity: number;
  unit: string;
  price: number;
  isOptional: boolean;
};

type QuizSourceProposal = {
  title: string;
  items: QuizSourceItem[];
};

export type QuizServiceId = "standard" | "turnkey" | "custom";

export type QuizServiceOption = {
  id: QuizServiceId;
  title: string;
  description: string;
  /** Price at the volume baseline (volume = volumeBaseline). */
  basePrice: number;
  icon: "layers" | "package" | "sparkles";
};

export type QuizAddon =
  | {
      id: string;
      title: string;
      description: string;
      kind: "percent";
      /** e.g. 20 → +20% */
      value: number;
    }
  | {
      id: string;
      title: string;
      description: string;
      kind: "fixed";
      value: number;
    };

export type QuizConfig = {
  services: QuizServiceOption[];
  volumeMin: number;
  volumeMax: number;
  volumeDefault: number;
  volumeBaseline: number;
  volumeUnit: string;
  volumeLabel: string;
  addons: QuizAddon[];
};

export type QuizEstimateInput = {
  config: QuizConfig;
  selectedService: QuizServiceId | null;
  volume: number;
  selectedOptionIds: string[];
};

export type QuizEstimateBreakdown = {
  serviceTitle: string | null;
  volume: number;
  volumeUnit: string;
  serviceAmount: number;
  addonLines: Array<{ id: string; title: string; amount: number }>;
  total: number;
};

function sumIncluded(items: QuizSourceItem[]): number {
  return roundMoney(
    items.reduce((sum, item) => sum + lineTotal({ ...item, isSelected: true }), 0)
  );
}

/** Build interactive quiz options from the current КП composition. */
export function buildQuizConfig(proposal: QuizSourceProposal): QuizConfig {
  const baseItems = proposal.items.filter((i) => !i.isOptional);
  const optionalItems = proposal.items.filter((i) => i.isOptional);

  const baseSum = sumIncluded(baseItems.length ? baseItems : proposal.items);
  const optionalSum = sumIncluded(optionalItems);
  const anchor = Math.max(50_000, baseSum || optionalSum || 300_000);

  const services: QuizServiceOption[] = [
    {
      id: "standard",
      title: "Стандартный проект",
      description: "Базовый состав работ из вашего КП без расширения.",
      basePrice: roundMoney(anchor),
      icon: "layers",
    },
    {
      id: "turnkey",
      title: "Комплекс под ключ",
      description: "База плюс типовые доп. работы и сопровождение сдачи.",
      basePrice: roundMoney(anchor + Math.max(optionalSum, roundMoney(anchor * 0.35))),
      icon: "package",
    },
    {
      id: "custom",
      title: "Индивидуальный заказ",
      description: "Расширенный объём, приоритет и гибкая кастомизация.",
      basePrice: roundMoney(
        (anchor + Math.max(optionalSum, roundMoney(anchor * 0.35))) * 1.25
      ),
      icon: "sparkles",
    },
  ];

  const addons: QuizAddon[] = [
    {
      id: "rush",
      title: "Срочный монтаж (+20%)",
      description: "Приоритет в очереди и ускоренный старт работ.",
      kind: "percent",
      value: 20,
    },
  ];

  for (const item of optionalItems.slice(0, 4)) {
    addons.push({
      id: `item:${item.id}`,
      title: item.title,
      description: item.description?.trim() || `${item.quantity} ${item.unit}`,
      kind: "fixed",
      value: lineTotal({ ...item, isSelected: true }),
    });
  }

  if (!optionalItems.some((i) => /премиум|материал/i.test(i.title))) {
    addons.push({
      id: "premium-materials",
      title: "Премиум материалы",
      description: "Повышенный класс комплектующих и отделки.",
      kind: "fixed",
      value: roundMoney(anchor * 0.12),
    });
  }

  if (!optionalItems.some((i) => /доставк|уборк/i.test(i.title))) {
    addons.push({
      id: "delivery-cleanup",
      title: "Доставка и уборка",
      description: "Логистика на объект и клининг после работ.",
      kind: "fixed",
      value: roundMoney(Math.max(25_000, anchor * 0.05)),
    });
  }

  const avgQty = Math.max(
    1,
    Math.round(
      (baseItems.length
        ? baseItems.reduce((s, i) => s + Math.max(1, i.quantity), 0) / baseItems.length
        : 10) || 10
    )
  );
  const volumeBaseline = Math.min(100, Math.max(1, avgQty));
  const volumeUnit =
    baseItems.find((i) => i.unit)?.unit ||
    optionalItems.find((i) => i.unit)?.unit ||
    "ед.";

  return {
    services,
    volumeMin: 1,
    volumeMax: Math.max(20, volumeBaseline * 5),
    volumeDefault: volumeBaseline,
    volumeBaseline,
    volumeUnit,
    volumeLabel: "Объём работ",
    addons,
  };
}

export function calculateQuizEstimate(
  input: QuizEstimateInput
): QuizEstimateBreakdown {
  const { config, selectedService, volume, selectedOptionIds } = input;
  const service = config.services.find((s) => s.id === selectedService) ?? null;
  const safeVolume = Math.min(
    config.volumeMax,
    Math.max(config.volumeMin, Number.isFinite(volume) ? volume : config.volumeDefault)
  );

  if (!service) {
    return {
      serviceTitle: null,
      volume: safeVolume,
      volumeUnit: config.volumeUnit,
      serviceAmount: 0,
      addonLines: [],
      total: 0,
    };
  }

  const unitPrice = service.basePrice / Math.max(1, config.volumeBaseline);
  const serviceAmount = roundMoney(unitPrice * safeVolume);

  const selected = new Set(selectedOptionIds);
  const addonLines: QuizEstimateBreakdown["addonLines"] = [];

  for (const addon of config.addons) {
    if (!selected.has(addon.id)) continue;
    const amount =
      addon.kind === "percent"
        ? roundMoney((serviceAmount * addon.value) / 100)
        : roundMoney(addon.value);
    addonLines.push({ id: addon.id, title: addon.title, amount });
  }

  const total = roundMoney(
    serviceAmount + addonLines.reduce((sum, line) => sum + line.amount, 0)
  );

  return {
    serviceTitle: service.title,
    volume: safeVolume,
    volumeUnit: config.volumeUnit,
    serviceAmount,
    addonLines,
    total,
  };
}

export function buildQuizWhatsAppMessage(input: {
  contactName: string;
  contactPhone: string;
  proposalTitle: string;
  estimate: QuizEstimateBreakdown;
}): string {
  const options =
    input.estimate.addonLines.length > 0
      ? input.estimate.addonLines
          .map((l) => `${l.title} (${formatMoney(l.amount)})`)
          .join(", ")
      : "без дополнительных опций";

  return [
    `Здравствуйте! Меня зовут ${input.contactName}.`,
    `Нужна точная смета по «${input.proposalTitle}».`,
    `Услуга: ${input.estimate.serviceTitle ?? "—"}.`,
    `Объём: ${input.estimate.volume} ${input.estimate.volumeUnit}.`,
    `Опции: ${options}.`,
    `Ориентир: ${formatMoney(input.estimate.total)}.`,
    `Мой WhatsApp/телефон: ${input.contactPhone}.`,
  ].join(" ");
}

export type PublicProposalItem = {
  id: string;
  title: string;
  description: string | null;
  quantity: number;
  unit: string;
  price: number;
  isOptional: boolean;
  isSelected: boolean;
  sortOrder: number;
};

export type PublicProposalCompany = {
  companyName: string | null;
  phone: string | null;
  whatsapp: string | null;
  telegramUsername: string | null;
  brandColor: string;
  logoUrl: string | null;
  requisites: string | null;
};

export type PublicProposalData = {
  id: string;
  slug: string;
  clientName: string;
  title: string;
  status: string;
  validUntil: string | null;
  discountAmount: number;
  discountType: string;
  prepaymentPercent: number;
  termsText: string | null;
  totalAmount: number;
  approvedAt: string | null;
  urgency?: string | null;
  approverName?: string | null;
  approverPhone?: string | null;
  createdAt: string;
  items: PublicProposalItem[];
  company: PublicProposalCompany;
};

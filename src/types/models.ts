export type Role = "ADMIN" | "SALESMAN";
export type InvoiceStatus = "DRAFT" | "SENT" | "PAID";
export type PaymentMethod = "CASH" | "CREDIT" | "ACH" | "CHECK";

export type UserSummary = { id: string; name: string; email?: string; role?: Role; active?: boolean; createdAt?: string };

export type Pan = { id: string; code: string; label: string | null };

export type Category = { id: string; name: string };

export type TaxJurisdiction = {
  id: string;
  state: string;
  county: string | null;
  stateRate: string;
  countyRate: string;
};

export type Customer = {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  panId: string;
  pan: Pan;
  taxJurisdictionId: string | null;
  taxJurisdiction: Pick<TaxJurisdiction, "id" | "state" | "county"> | null;
  active: boolean;
};

export type PanCategoryMarkup = { id: string; panId: string; categoryId: string; markupPercent: string };

export type Item = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  cost?: string; // absent for salesman-role responses
  categoryId?: string; // absent for salesman-role responses
  category?: Category; // absent for salesman-role responses
  taxable: boolean;
  active: boolean;
};

export type InvoiceLineItem = {
  id: string;
  itemId: string;
  item: { id: string; sku: string; name: string; unit: string };
  description: string;
  qty: string;
  computedUnitPrice: string;
  finalUnitPrice: string;
  overridden: boolean;
  lineTotal: string;
  taxable: boolean;
  sortOrder: number;
};

export type Invoice = {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customer: { id: string; name: string };
  createdByUserId: string;
  createdByUser?: UserSummary;
  salesmanId: string;
  salesman: UserSummary;
  invoiceDate: string;
  dueDate: string | null;
  status: InvoiceStatus;
  notes: string | null;
  subtotal: string;
  taxState: string | null;
  taxCounty: string | null;
  stateTaxRate: string;
  countyTaxRate: string;
  stateTaxAmount: string;
  countyTaxAmount: string;
  total: string;
  needsReview: boolean;
  reviewedAt: string | null;
  reviewedByUser?: UserSummary | null;
  lineItems: InvoiceLineItem[];
  createdAt: string;
};

export type Expense = {
  id: string;
  payee: string;
  amount: string;
  date: string;
  category: string;
  paymentMethod: PaymentMethod;
  notes: string | null;
  createdByUser?: UserSummary;
};

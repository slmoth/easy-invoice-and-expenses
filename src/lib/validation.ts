import { z } from "zod";

export const invoiceLineInputSchema = z.object({
  itemId: z.string().min(1),
  description: z.string().min(1).max(500),
  qty: z.coerce.number().positive(),
  // Present only when the caller is overriding the computed price
  // (salesman override, flagged for review; or admin override).
  unitPriceOverride: z.coerce.number().nonnegative().optional(),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().min(1),
  invoiceDate: z.coerce.date(),
  dueDate: z.coerce.date().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  status: z.enum(["DRAFT", "SENT", "PAID"]).optional(),
  lineItems: z.array(invoiceLineInputSchema).min(1),
});

export const updateInvoiceSchema = z.object({
  invoiceDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  status: z.enum(["DRAFT", "SENT", "PAID"]).optional(),
  salesmanId: z.string().optional(),
  lineItems: z.array(invoiceLineInputSchema).min(1).optional(),
});

export const customerSchema = z.object({
  name: z.string().min(1).max(200),
  contactName: z.string().max(200).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal("")),
  address: z.string().max(500).optional().nullable(),
  panId: z.string().min(1),
  taxJurisdictionId: z.string().min(1),
  active: z.boolean().optional(),
});

export const itemSchema = z.object({
  sku: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  unit: z.string().min(1).max(20).default("ea"),
  cost: z.coerce.number().nonnegative(),
  categoryId: z.string().min(1),
  taxable: z.boolean().optional(),
  active: z.boolean().optional(),
});

export const categorySchema = z.object({
  name: z.string().min(1).max(100),
});

export const panSchema = z.object({
  code: z.string().min(1).max(50),
  label: z.string().max(200).optional().nullable(),
});

export const panCategoryMarkupSchema = z.object({
  panId: z.string().min(1),
  categoryId: z.string().min(1),
  markupPercent: z.coerce.number().min(-100).max(1000),
});

export const taxJurisdictionSchema = z.object({
  state: z
    .string()
    .trim()
    .min(2)
    .max(2)
    .transform((v) => v.toUpperCase()),
  county: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  stateRate: z.coerce.number().min(0).max(100),
  countyRate: z.coerce.number().min(0).max(100).optional(),
});

export const expenseSchema = z.object({
  payee: z.string().min(1).max(200),
  amount: z.coerce.number().positive(),
  date: z.coerce.date(),
  category: z.string().min(1).max(100),
  paymentMethod: z.enum(["CASH", "CREDIT", "ACH", "CHECK"]),
  notes: z.string().max(2000).optional().nullable(),
});

export const userCreateSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(200),
  role: z.enum(["ADMIN", "SALESMAN"]),
  password: z.string().min(8).max(200),
});

export const userUpdateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  role: z.enum(["ADMIN", "SALESMAN"]).optional(),
  active: z.boolean().optional(),
  password: z.string().min(8).max(200).optional(),
});

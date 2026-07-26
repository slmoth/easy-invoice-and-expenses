import { prisma } from "@/lib/prisma";
import { computeUnitPrice, sumLineTotal, sumInvoiceTotal, computeTaxAmount } from "@/lib/pricing";
import { generateInvoiceNumber } from "@/lib/invoiceNumber";
import type { z } from "zod";
import type { createInvoiceSchema, invoiceLineInputSchema } from "@/lib/validation";

type LineInput = z.infer<typeof invoiceLineInputSchema>;
type CreateInput = z.infer<typeof createInvoiceSchema>;

/**
 * Shared by invoice create (POST /api/invoices) and admin edit
 * (PATCH /api/invoices/[id]). Always recomputes the "correct" price from the
 * pricing engine for every line, then applies an override on top if the
 * caller supplied one. Any line where the final price differs from the
 * computed price marks the whole invoice for admin review — this is the only
 * guardrail once a price is overridden, per the "allow full override, flag
 * for review" policy: nothing blocks the override, but nothing that deviates
 * from the customer's group pricing goes unnoticed either.
 *
 * Sales tax is computed the same "always recompute" way, from the
 * customer's assigned TaxJurisdiction (state rate + county add-on rate)
 * applied to whichever lines are taxable (copied from each item's
 * `taxable` flag at this moment). A customer with no jurisdiction set
 * can't be invoiced for taxable lines — same "don't guess" policy as an
 * unset PAN/category markup.
 */
export async function buildLineItemsData(customerId: string, lines: LineInput[]) {
  const customer = await prisma.customer.findUniqueOrThrow({
    where: { id: customerId },
    include: { taxJurisdiction: true },
  });

  const items = await prisma.item.findMany({
    where: { id: { in: lines.map((l) => l.itemId) } },
  });
  const itemById = new Map(items.map((i) => [i.id, i]));

  let anyOverridden = false;

  const lineData = await Promise.all(
    lines.map(async (line, index) => {
      const item = itemById.get(line.itemId);
      if (!item) throw new Error(`Item ${line.itemId} not found`);

      const computedUnitPrice = await computeUnitPrice(line.itemId, customer.panId);
      const finalUnitPrice =
        line.unitPriceOverride !== undefined ? line.unitPriceOverride.toFixed(2) : computedUnitPrice;
      const overridden = finalUnitPrice !== computedUnitPrice;
      if (overridden) anyOverridden = true;

      return {
        itemId: item.id,
        description: line.description || item.name,
        qty: line.qty.toString(),
        computedUnitPrice,
        finalUnitPrice,
        overridden,
        lineTotal: sumLineTotal(line.qty, finalUnitPrice),
        taxable: item.taxable,
        sortOrder: index,
      };
    })
  );

  const subtotal = sumInvoiceTotal(lineData.map((l) => l.lineTotal));
  const taxableSubtotal = sumInvoiceTotal(lineData.filter((l) => l.taxable).map((l) => l.lineTotal));

  if (Number(taxableSubtotal) > 0 && !customer.taxJurisdiction) {
    throw new Error(
      `${customer.name} has no tax jurisdiction (state/county) assigned yet. Ask an admin to set one on the Customers page before invoicing taxable items.`
    );
  }

  const stateTaxRate = customer.taxJurisdiction?.stateRate.toString() ?? "0";
  const countyTaxRate = customer.taxJurisdiction?.countyRate.toString() ?? "0";
  const stateTaxAmount = computeTaxAmount(taxableSubtotal, stateTaxRate);
  const countyTaxAmount = computeTaxAmount(taxableSubtotal, countyTaxRate);
  const total = sumInvoiceTotal([subtotal, stateTaxAmount, countyTaxAmount]);

  return {
    lineData,
    subtotal,
    taxState: customer.taxJurisdiction?.state ?? null,
    taxCounty: customer.taxJurisdiction?.county ?? null,
    stateTaxRate,
    countyTaxRate,
    stateTaxAmount,
    countyTaxAmount,
    total,
    needsReview: anyOverridden,
  };
}

export async function createInvoice(input: CreateInput, actingUserId: string) {
  const {
    lineData,
    subtotal,
    taxState,
    taxCounty,
    stateTaxRate,
    countyTaxRate,
    stateTaxAmount,
    countyTaxAmount,
    total,
    needsReview,
  } = await buildLineItemsData(input.customerId, input.lineItems);
  const invoiceNumber = await generateInvoiceNumber();

  return prisma.invoice.create({
    data: {
      invoiceNumber,
      customerId: input.customerId,
      createdByUserId: actingUserId,
      salesmanId: actingUserId,
      invoiceDate: input.invoiceDate,
      dueDate: input.dueDate ?? null,
      notes: input.notes ?? null,
      status: input.status ?? "DRAFT",
      subtotal,
      taxState,
      taxCounty,
      stateTaxRate,
      countyTaxRate,
      stateTaxAmount,
      countyTaxAmount,
      total,
      needsReview,
      lineItems: { create: lineData },
    },
    include: { customer: true, salesman: true, createdByUser: true, lineItems: { include: { item: true } } },
  });
}

import { prisma } from "@/lib/prisma";

/**
 * All currency math here is done in integer cents and only converted back to
 * a decimal string at the boundary, to avoid floating point drift when
 * summing many small line items.
 */
function toCents(value: number | string): number {
  return Math.round(Number(value) * 100);
}

function centsToDecimalString(cents: number): string {
  return (cents / 100).toFixed(2);
}

/**
 * Computes the unit price for a single item given a customer's PAN, from the
 * item's current cost, its category, and that (PAN, category) pair's markup
 * percentage. Returns a decimal string like "12.34".
 *
 * Throws if no PanCategoryMarkup row exists for the item's category under
 * this PAN — an admin must define a markup for every category under every
 * PAN before items in that category can be invoiced to a customer on that
 * PAN, since there is no safe default markup to fall back to.
 */
export async function computeUnitPrice(itemId: string, panId: string): Promise<string> {
  const item = await prisma.item.findUniqueOrThrow({ where: { id: itemId } });
  const markup = await prisma.panCategoryMarkup.findUnique({
    where: { panId_categoryId: { panId, categoryId: item.categoryId } },
  });

  if (!markup) {
    throw new Error(
      `No markup defined for category "${(await prisma.category.findUniqueOrThrow({ where: { id: item.categoryId } })).name}" under this customer's PAN. Ask an admin to set one on the Pricing page.`
    );
  }

  const costCents = toCents(item.cost.toString());
  const markupPercent = Number(markup.markupPercent.toString());
  const priceCents = Math.round(costCents * (1 + markupPercent / 100));
  return centsToDecimalString(priceCents);
}

/**
 * Batch version used by the invoice form: given a customer, returns a map of
 * itemId -> computed unit price for every active item.
 */
export async function computeAllPricesForCustomer(
  customerId: string
): Promise<Record<string, string>> {
  const customer = await prisma.customer.findUniqueOrThrow({ where: { id: customerId } });
  const [items, markupRows] = await Promise.all([
    prisma.item.findMany({ where: { active: true } }),
    prisma.panCategoryMarkup.findMany({ where: { panId: customer.panId } }),
  ]);

  const markupByCategoryId = new Map(markupRows.map((m) => [m.categoryId, m]));
  const result: Record<string, string> = {};

  for (const item of items) {
    const markup = markupByCategoryId.get(item.categoryId);
    if (!markup) continue; // no markup set for this PAN/category yet; omit rather than guess
    const costCents = toCents(item.cost.toString());
    const markupPercent = Number(markup.markupPercent.toString());
    const priceCents = Math.round(costCents * (1 + markupPercent / 100));
    result[item.id] = centsToDecimalString(priceCents);
  }

  return result;
}

export function sumLineTotal(qty: number | string, unitPrice: number | string): string {
  const qtyCents = Math.round(Number(qty) * 100);
  const priceCents = toCents(unitPrice);
  // qty may be fractional (e.g. 1.5 cases), so multiply as cents*hundredths then rescale.
  const totalCents = Math.round((qtyCents * priceCents) / 100);
  return centsToDecimalString(totalCents);
}

export function sumInvoiceTotal(lineTotals: Array<number | string>): string {
  const totalCents = lineTotals.reduce<number>((acc, t) => acc + toCents(t), 0);
  return centsToDecimalString(totalCents);
}

/** Tax owed on a taxable amount at a given percent, e.g. ("100.00", "8.25") -> "8.25". */
export function computeTaxAmount(taxableAmount: number | string, taxRatePercent: number | string): string {
  const taxableCents = toCents(taxableAmount);
  const rate = Number(taxRatePercent);
  const taxCents = Math.round(taxableCents * (rate / 100));
  return centsToDecimalString(taxCents);
}

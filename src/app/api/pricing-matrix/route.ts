import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { panCategoryMarkupSchema } from "@/lib/validation";
import { naturalCompare } from "@/lib/naturalSort";

/**
 * The full PAN x Category markup grid, for the admin Pricing page. Returns
 * pans/categories plus every markup row set so far — cells with no row yet
 * are simply absent, which the UI renders as an empty/"not set" cell rather
 * than guessing a default.
 */
export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const [pans, categories, markups] = await Promise.all([
    prisma.pan.findMany(),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.panCategoryMarkup.findMany(),
  ]);
  pans.sort((a, b) => naturalCompare(a.code, b.code));

  return NextResponse.json({ pans, categories, markups });
}

/**
 * Upserts a single (PAN, category) markup cell. Called on blur from the
 * pricing grid, one cell at a time, rather than replacing the whole grid, so
 * a mistake in one cell can't clobber unrelated ones.
 */
export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = panCategoryMarkupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { panId, categoryId, markupPercent } = parsed.data;

  const markup = await prisma.panCategoryMarkup.upsert({
    where: { panId_categoryId: { panId, categoryId } },
    update: { markupPercent: markupPercent.toFixed(2) },
    create: { panId, categoryId, markupPercent: markupPercent.toFixed(2) },
  });

  return NextResponse.json(markup);
}

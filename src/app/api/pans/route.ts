import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { panSchema } from "@/lib/validation";
import { naturalCompare } from "@/lib/naturalSort";

// PAN assignment/pricing setup is an admin-only concern — salesmen never
// need the raw PAN list (they see prices already resolved for whichever
// customer they picked, via /api/customers/[id]/pricing).
export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const pans = await prisma.pan.findMany();
  pans.sort((a, b) => naturalCompare(a.code, b.code));
  return NextResponse.json(pans);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = panSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const pan = await prisma.pan.create({ data: parsed.data });
  return NextResponse.json(pan, { status: 201 });
}

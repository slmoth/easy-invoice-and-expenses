import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { taxJurisdictionSchema } from "@/lib/validation";

// Tax jurisdiction management is an admin-only concern — salesmen never need
// the raw rate table (they see a resolved preview via
// /api/customers/[id]/tax when building an invoice).
export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const jurisdictions = await prisma.taxJurisdiction.findMany({
    orderBy: [{ state: "asc" }, { county: "asc" }],
  });
  return NextResponse.json(jurisdictions);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = taxJurisdictionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.taxJurisdiction.findFirst({
    where: { state: parsed.data.state, county: parsed.data.county },
  });
  if (existing) {
    return NextResponse.json(
      { error: `A jurisdiction for ${parsed.data.state}${parsed.data.county ? " / " + parsed.data.county : ""} already exists.` },
      { status: 409 }
    );
  }

  const jurisdiction = await prisma.taxJurisdiction.create({ data: parsed.data });
  return NextResponse.json(jurisdiction, { status: 201 });
}

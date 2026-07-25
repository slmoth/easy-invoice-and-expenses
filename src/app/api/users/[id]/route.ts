import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { userUpdateSchema } from "@/lib/validation";
import bcrypt from "bcryptjs";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const { user: actingUser } = auth;

  const body = await req.json();
  const parsed = userUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;

  const target = await prisma.user.findUnique({ where: { id: params.id } });
  if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Guard against an admin locking themselves (or the whole team) out:
  // deactivating/demoting yourself, or removing the last active admin.
  const demotingOrDeactivatingAdmin =
    target.role === "ADMIN" &&
    ((input.role && input.role !== "ADMIN") || input.active === false);

  if (demotingOrDeactivatingAdmin) {
    if (target.id === actingUser.id) {
      return NextResponse.json(
        { error: "You cannot demote or deactivate your own account." },
        { status: 400 }
      );
    }
    const otherActiveAdmins = await prisma.user.count({
      where: { role: "ADMIN", active: true, id: { not: target.id } },
    });
    if (otherActiveAdmins === 0) {
      return NextResponse.json(
        { error: "At least one active admin must remain." },
        { status: 400 }
      );
    }
  }

  const data: Record<string, unknown> = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.role !== undefined) data.role = input.role;
  if (input.active !== undefined) data.active = input.active;
  if (input.password) data.passwordHash = await bcrypt.hash(input.password, 10);

  const updated = await prisma.user.update({
    where: { id: params.id },
    data,
    select: { id: true, email: true, name: true, role: true, active: true, createdAt: true },
  });

  return NextResponse.json(updated);
}

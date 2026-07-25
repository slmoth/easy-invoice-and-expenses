import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";

export type SessionUser = {
  id: string;
  role: "ADMIN" | "SALESMAN";
  name?: string | null;
  email?: string | null;
};

/**
 * Every API route that touches invoices, customers, pricing, expenses, or
 * reports must call one of these instead of trusting anything from the
 * client. The UI hides admin-only controls, but that's cosmetic — this is
 * the actual access boundary.
 */
export async function requireUser(): Promise<
  { user: SessionUser } | { error: NextResponse }
> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { user: session.user as SessionUser };
}

export async function requireAdmin(): Promise<
  { user: SessionUser } | { error: NextResponse }
> {
  const result = await requireUser();
  if ("error" in result) return result;
  if (result.user.role !== "ADMIN") {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return result;
}

import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

const ADMIN_ONLY_PREFIXES = [
  "/customers",
  "/items",
  "/categories",
  "/pricing",
  "/tax-jurisdictions",
  "/expenses",
  "/reports",
  "/review",
  "/users",
];

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;

    // Defense in depth: every admin-only API route already re-checks the
    // role itself, but this stops a salesman from even loading the page
    // shell for admin-only sections.
    if (token?.role === "SALESMAN" && ADMIN_ONLY_PREFIXES.some((p) => path.startsWith(p))) {
      return NextResponse.redirect(new URL("/invoices", req.url));
    }
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
    pages: { signIn: "/login" },
  }
);

export const config = {
  matcher: [
    "/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)",
  ],
};

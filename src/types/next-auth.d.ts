import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "ADMIN" | "SALESMAN";
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    role: "ADMIN" | "SALESMAN";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "ADMIN" | "SALESMAN";
  }
}

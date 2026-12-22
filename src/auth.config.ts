import type { NextAuthConfig } from "next-auth";

// Edge-safe half of the Auth.js config (used by middleware). No database access here.
const PUBLIC_PATHS = ["/login", "/api/auth", "/api/jobs/run", "/manifest.webmanifest", "/sw.js", "/icons", "/offline"];

export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (token.id) session.user.id = token.id;
      if (token.role) session.user.role = token.role;
      return session;
    },
    // Coarse route protection only. Every page, action and route handler re-checks on the server.
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      if (pathname === "/" || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
      if (!auth?.user) return false;
      if (pathname.startsWith("/admin") && auth.user.role !== "ADMIN") {
        return Response.redirect(new URL("/dashboard", request.nextUrl));
      }
      return true;
    },
  },
} satisfies NextAuthConfig;

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { routeDecision } from "@/lib/auth/route-rules";
import { buildCsp } from "@/lib/security/csp";

export default auth((req) => {
  const decision = routeDecision(req.nextUrl.pathname, req.auth);

  if (decision === "login") {
    const url = new URL("/login", req.nextUrl);
    url.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  if (decision === "forbidden") {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }

  // Next.js reads the nonce from the request's CSP header and adds it to its own scripts.
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp({ isProd: process.env.NODE_ENV === "production", nonce });
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
});

export const config = {
  // Bỏ qua api (tự guard), static, image, favicon
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};

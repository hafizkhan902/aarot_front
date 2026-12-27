import { NextResponse, type NextRequest } from "next/server";
import { resolveServerRedirect } from "@/lib/seo-server";

const BYPASS_PREFIXES = [
  "/api",
  "/_next",
  "/admin",
  "/seller",
  "/account",
  "/cart",
  "/checkout",
  "/order-confirmation",
  "/order-lookup",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const normalizedPath = pathname.replace(/\/+/g, "/");

  if (
    normalizedPath === "/admin/login" ||
    normalizedPath.startsWith("/admin/login/")
  ) {
    return new NextResponse("Not Found", { status: 404 });
  }

  if (
    BYPASS_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix)) ||
    normalizedPath.includes(".")
  ) {
    return NextResponse.next();
  }

  const resolved = await resolveServerRedirect(normalizedPath);
  if (resolved?.matched && resolved.redirect?.toUrl) {
    const target = resolved.redirect.toUrl.trim();
    const destination = /^https?:\/\//i.test(target)
      ? target
      : new URL(target, request.url);
    return NextResponse.redirect(destination, {
      status: resolved.redirect.statusCode || 301,
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

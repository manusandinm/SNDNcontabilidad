import { NextResponse, type NextRequest } from "next/server";
import { authRequired, SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

// Comprobación rápida de sesión antes de cada página.
// Las Server Actions vuelven a comprobarla (requireUser) porque son endpoints POST.
export async function proxy(request: NextRequest) {
  if (!authRequired()) return NextResponse.next();

  const user = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (user) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!login|api/cron|_next/static|_next/image|favicon.ico|logo-sndn.svg|icon.svg).*)"],
};

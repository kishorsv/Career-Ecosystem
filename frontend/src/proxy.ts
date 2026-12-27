import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE_NAME, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/server/auth";

export const config = {
  matcher: ["/dashboard/:path*", "/career-twin", "/career-twin/:path*"],
};

function getRoleFromDashboardPath(pathname: string): string | null {
  const seg = pathname.split("/")[2];
  if (seg === "student" || seg === "company" || seg === "college" || seg === "admin") {
    return seg;
  }
  return null;
}

/**
 * Next.js 16 network boundary Proxy enforcing role-isolated dashboard navigation
 * and strict protection when ENFORCE_STRICT_DASHBOARD_AUTH=true or signed session exists.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isDashboard = pathname.startsWith("/dashboard");
  const isCareerTwin = pathname === "/career-twin" || pathname.startsWith("/career-twin/");
  if (!isDashboard && !isCareerTwin) {
    return NextResponse.next();
  }

  const targetRole = isDashboard ? getRoleFromDashboardPath(pathname) : "student";
  const rawSession = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(rawSession);

  // If authenticated via signed server cookie, strictly enforce role boundary
  if (session) {
    if (isCareerTwin && session.role !== "student" && session.role !== "admin") {
      return NextResponse.redirect(
        new URL(`/dashboard/${session.role}`, request.url)
      );
    }
    if (isDashboard && targetRole && targetRole !== session.role && session.role !== "admin") {
      return NextResponse.redirect(
        new URL(`/dashboard/${session.role}`, request.url)
      );
    }
    if (pathname === "/dashboard") {
      return NextResponse.redirect(
        new URL(`/dashboard/${session.role}`, request.url)
      );
    }
    return NextResponse.next();
  }

  // Enforce redirect to login when strict dashboard auth is turned on
  const strictAuth = process.env.ENFORCE_STRICT_DASHBOARD_AUTH === "true";
  const hasSupabaseSession = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  const hasDemoPreview = Boolean(request.cookies.get(DEMO_COOKIE_NAME)?.value);

  if (strictAuth && !hasSupabaseSession && !hasDemoPreview) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

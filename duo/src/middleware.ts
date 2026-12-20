import { NextResponse, type NextRequest } from "next/server";

// Cheap edge check for the session cookie; real validation happens server-side.
const PUBLIC = ["/login", "/signup", "/join", "/offline"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (!req.cookies.get("duo_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|icons|manifest.webmanifest|sw.js|favicon.ico|.*\\.png$).*)"],
};

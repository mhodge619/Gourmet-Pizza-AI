import { NextResponse } from "next/server";
import { hosted, lifetime, pilot, sessionToken, signIn, signOut, staffCookie, staffOrigin } from "../../../lib/staff/access";

export async function POST(request: Request) {
  if (!pilot()) return new Response(null, { status:404 });
  if (!staffOrigin(request)) return new Response(null, { status:403 });
  if (Number(request.headers.get("content-length") ?? Infinity) > 512 ||
      !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))
    return new Response(null, {status:400});
  const form = new URLSearchParams(await request.text());
  const logout = form.get("action") === "logout";
  const token = logout ? null : signIn(form.get("code") ?? "");
  if (logout || token) signOut(sessionToken(request));
  const location = logout ? "/staff" : token ? "/dashboard" : "/staff?failed=1";
  const response = new NextResponse(null, {status:303, headers: {
    Location:location, "Cache-Control":"private, no-store",
  }});
  if (logout || token) response.cookies.set(staffCookie(), token ?? "", {
    httpOnly:true, sameSite:"strict", path:"/", secure:hosted() || new URL(request.url).protocol === "https:",
    maxAge:token ? lifetime : 0,
  });
  return response;
}

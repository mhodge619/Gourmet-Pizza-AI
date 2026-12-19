import { pilot } from "../../../lib/staff/access";
import { pronunciations, spellingList } from "../../../lib/menu/pronunciation-store";

export async function POST(request: Request) {
  if (pilot()) return new Response(null,{status:404});
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      request.headers.get("origin") !== url.protocol + "//" + host ||
      request.headers.get("sec-fetch-site") === "cross-site")
    return new Response(null,{status:403});
  if (Number(request.headers.get("content-length") ?? 0) > 65536)
    return new Response(null,{status:413});
  const input = spellingList.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({error:"Use letters, spaces, apostrophes and hyphens only."},{status:400});
  try {
    return Response.json(pronunciations.save(input.data));
  } catch {
    return Response.json({error:"Could not save. Check data/runtime/pronunciations.json."},{status:500});
  }
}

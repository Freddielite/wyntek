import { saveConfig } from "@/lib/customizer";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request) {
  // The saved-configs file self-limits to 500 entries via a sliding window,
  // but without a per-IP throttle an attacker could flood it faster than
  // real customers, evicting other buyers' configs. Cap requests per IP.
  const ip = getClientIp(request);
  const { limited } = rateLimit(`customizer-save:${ip}`, 20, 60 * 1000);
  if (limited) {
    return Response.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { templateKey, config } = body;
  // back-compat: old clients posted the config directly with no wrapper
  const entry = await saveConfig(templateKey, config || body);
  return Response.json({ id: entry.id }, { status: 201 });
}

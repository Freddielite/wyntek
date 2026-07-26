import { computeDigest } from "@/lib/digest";
import { notifyDigest } from "@/lib/notify";
import { isAuthorized } from "@/lib/projects";

function isAuthorizedForDigest(request) {
  if (isAuthorized(request)) return true; // logged-in admin, e.g. the "Send digest now" button
  const url = new URL(request.url);
  const secret = url.searchParams.get("secret");
  return !!process.env.CRON_SECRET && secret === process.env.CRON_SECRET;
}

export async function GET(request) {
  return handle(request);
}
export async function POST(request) {
  return handle(request);
}

async function handle(request) {
  if (!isAuthorizedForDigest(request)) {
    return Response.json({ error: "Not authorized" }, { status: 401 });
  }
  const digest = await computeDigest();
  const result = await notifyDigest(digest.text);
  if (result.sent) {
    console.log("[telegram] Daily digest sent");
  } else {
    console.warn("[telegram] Daily digest NOT sent:", result.reason);
  }
  return Response.json({ ...result, ...digest }, { status: result.sent ? 200 : 502 });
}

import { isAuthorized } from "@/lib/projects";
import { notifyNewLead } from "@/lib/notify";

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const result = await notifyNewLead({
    name: "Test notification",
    email: "test@wyntek.local",
    need: "Dashboard test button",
    message: "If you can read this in Telegram, lead notifications are working. 🎉",
  });
  return Response.json(result, { status: result.sent ? 200 : 502 });
}

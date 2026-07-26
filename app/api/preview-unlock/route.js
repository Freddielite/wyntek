import { addPreviewUnlock, getPreviewUnlocks } from "@/lib/preview-unlocks";
import { isAuthorized } from "@/lib/projects";

// Admin only: list who has unlocked live previews (a lightweight lead list).
export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const unlocks = await getPreviewUnlocks();
  return Response.json({ unlocks });
}

// Public: called when a visitor unlocks the real live preview in the
// customizer (real photos/contact details instead of the demo placeholders).
export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  const result = await addPreviewUnlock(body);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ ok: true }, { status: 201 });
}

import { isAuthorized } from "@/lib/projects";

// isAuthorized() itself tracks failed attempts per IP and locks out further
// tries for a window once too many wrong passwords have come in, and
// refuses the default password outright once NODE_ENV=production. See
// lib/projects.js.
export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json(
      { ok: false, error: "Wrong password", customPassword: !!process.env.ADMIN_PASSWORD },
      { status: 401 }
    );
  }
  return Response.json({ ok: true });
}

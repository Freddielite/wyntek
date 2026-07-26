import { getDisputeByToken } from "@/lib/disputes";

// Public on purpose: the token itself is the secret (same one that gates
// the download page), not a public/admin listing. Without a matching
// token there's nothing to find -- see getDisputeByToken.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const token = (searchParams.get("token") || "").trim();
  if (!token) {
    return Response.json({ error: "Missing token" }, { status: 400 });
  }
  const dispute = await getDisputeByToken(token);
  return Response.json({ dispute });
}

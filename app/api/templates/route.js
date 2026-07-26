import { isAuthorized } from "@/lib/projects";
import { listUploadedTemplates, deleteUploadedTemplate } from "@/lib/uploaded-templates";

// GET: list uploaded templates. Public gets just key+label+controls+defaults
// (what the customizer needs to render). No secrets live in a manifest, so the
// same shape is fine for the customizer client.
export async function GET() {
  const list = await listUploadedTemplates();
  const templates = list.map((t) => ({
    key: t.key,
    label: t.label,
    defaultConfig: t.defaultConfig,
    controls: t.controls,
    listing: t.listing || null,
    uploadedAt: t.uploadedAt,
  }));
  return Response.json({ templates });
}

export async function DELETE(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key");
  if (!key) return Response.json({ error: "No key given" }, { status: 400 });
  const removed = await deleteUploadedTemplate(key);
  if (!removed) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ ok: true });
}

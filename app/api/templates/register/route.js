import JSZip from "jszip";
import { isAuthorized } from "@/lib/projects";
import { validateManifest, registerUploadedTemplate } from "@/lib/uploaded-templates";

const MAX_SIZE = 20 * 1024 * 1024; // 20MB

// Admin-only: upload a template zip (must contain template.json + the template
// files). Registers it as a fully customizable template, identical to built-ins.
export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || typeof file.arrayBuffer !== "function") {
    return Response.json({ error: "No file provided" }, { status: 400 });
  }
  if (!file.name?.toLowerCase().endsWith(".zip")) {
    return Response.json({ error: "Upload a .zip containing your template." }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return Response.json({ error: "Template zip must be under 20MB." }, { status: 400 });
  }

  let zip;
  try {
    zip = await JSZip.loadAsync(Buffer.from(await file.arrayBuffer()));
  } catch {
    return Response.json({ error: "That file isn't a readable zip." }, { status: 400 });
  }

  // Some zips wrap everything in a single top folder. Detect and strip it so
  // "template.json" is found whether it's at the root or one level down.
  const names = Object.keys(zip.files).filter((n) => !n.startsWith("__MACOSX/"));
  let prefix = "";
  if (!zip.files["template.json"]) {
    const roots = new Set(names.map((n) => n.split("/")[0]));
    if (roots.size === 1) {
      const only = [...roots][0];
      if (zip.files[`${only}/template.json`]) prefix = `${only}/`;
    }
  }

  const manifestFile = zip.files[`${prefix}template.json`];
  if (!manifestFile) {
    return Response.json(
      { error: "No template.json found in the zip. It must include a manifest." },
      { status: 400 }
    );
  }

  let manifestRaw;
  try {
    manifestRaw = JSON.parse(await manifestFile.async("string"));
  } catch {
    return Response.json({ error: "template.json isn't valid JSON." }, { status: 400 });
  }

  const check = validateManifest(manifestRaw);
  if (!check.ok) {
    return Response.json({ error: check.error }, { status: 400 });
  }

  // Collect the files (stripping the wrapper prefix), skipping junk.
  const filesMap = {};
  await Promise.all(
    names.map(async (n) => {
      if (zip.files[n].dir) return;
      let rel = prefix && n.startsWith(prefix) ? n.slice(prefix.length) : n;
      if (!rel || rel.startsWith("__MACOSX/") || rel.includes("..")) return;
      filesMap[rel] = await zip.files[n].async("nodebuffer");
    })
  );

  const result = await registerUploadedTemplate(check.manifest, filesMap);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json(
    { key: result.meta.key, label: result.meta.label, replaced: result.replaced },
    { status: 201 }
  );
}

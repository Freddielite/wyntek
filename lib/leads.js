import { promises as fs } from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "data", "leads.json");

export async function getLeads() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const leads = JSON.parse(raw);
    return Array.isArray(leads) ? leads.map(normalize) : [];
  } catch {
    return [];
  }
}

async function writeLeads(leads) {
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(leads, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const LEAD_STATUSES = ["new", "contacted", "won", "lost"];

// Feature requests from the customizer land in this same leads pipeline
// (tagged via `need`), but a "new/contacted/won/lost" sales-pipeline status
// doesn't mean anything for them -- what matters is whether the request has
// been triaged into the template, quoted as custom work, or declined. Kept
// as a separate field (rather than repurposing `status`) so a request can't
// accidentally get swallowed into the regular sales-pipeline filters.
export const FEATURE_REQUEST_NEED = "Script feature request";
export const FEATURE_STATUSES = ["pending", "building-in", "custom-quote", "declined"];

function normalize(lead) {
  return {
    ...lead,
    status: LEAD_STATUSES.includes(lead.status) ? lead.status : "new",
    featureStatus: FEATURE_STATUSES.includes(lead.featureStatus) ? lead.featureStatus : "pending",
    notes: typeof lead.notes === "string" ? lead.notes : "",
    followUp: typeof lead.followUp === "string" ? lead.followUp.slice(0, 10) : "",
  };
}

export async function addLead(input) {
  const name = String(input.name || "").trim().slice(0, 100);
  const email = String(input.email || "").trim().slice(0, 150);
  const need = String(input.need || "").trim().slice(0, 100);
  const message = String(input.message || "").trim().slice(0, 2000);

  if (!name || !message || !EMAIL_RE.test(email)) {
    return { error: "Please provide your name, a valid email, and a message." };
  }

  const leads = await getLeads();
  const lead = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    name,
    email,
    need,
    message,
    createdAt: new Date().toISOString(),
    read: false,
    status: "new",
    featureStatus: "pending",
    notes: "",
    followUp: "",
  };
  leads.unshift(lead); // newest first
  await writeLeads(leads);
  return { lead };
}

export async function updateLead(id, patch) {
  const leads = await getLeads();
  const index = leads.findIndex((l) => l.id === id);
  if (index === -1) return null;
  if (typeof patch.read === "boolean") leads[index].read = patch.read;
  if (LEAD_STATUSES.includes(patch.status)) leads[index].status = patch.status;
  if (FEATURE_STATUSES.includes(patch.featureStatus)) leads[index].featureStatus = patch.featureStatus;
  if (typeof patch.notes === "string") leads[index].notes = patch.notes.slice(0, 2000);
  if (typeof patch.followUp === "string") leads[index].followUp = patch.followUp.slice(0, 10);
  await writeLeads(leads);
  return leads[index];
}

export async function deleteLead(id) {
  const leads = await getLeads();
  const next = leads.filter((l) => l.id !== id);
  if (next.length === leads.length) return false;
  await writeLeads(next);
  return true;
}

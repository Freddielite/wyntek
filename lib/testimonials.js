import { promises as fs } from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "data", "testimonials.json");

export async function getTestimonials() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const items = JSON.parse(raw);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

async function write(items) {
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(items, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

function sanitize(input) {
  return {
    name: String(input.name || "").trim().slice(0, 80),
    role: String(input.role || "").trim().slice(0, 100),
    quote: String(input.quote || "").trim().slice(0, 500),
  };
}

export async function addTestimonial(input) {
  const items = await getTestimonials();
  const item = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    ...sanitize(input),
  };
  items.push(item);
  await write(items);
  return item;
}

export async function updateTestimonial(id, input) {
  const items = await getTestimonials();
  const i = items.findIndex((t) => t.id === id);
  if (i === -1) return null;
  items[i] = { id, ...sanitize(input) };
  await write(items);
  return items[i];
}

export async function deleteTestimonial(id) {
  const items = await getTestimonials();
  const next = items.filter((t) => t.id !== id);
  if (next.length === items.length) return false;
  await write(next);
  return true;
}

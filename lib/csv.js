// Turns rows into a CSV string with proper quoting.
export function toCsv(columns, rows) {
  const escape = (v) => {
    let s = v === null || v === undefined ? "" : String(v);
    // Neutralize CSV/formula injection: a value starting with =, +, -, @, tab,
    // or CR would be interpreted as a formula by Excel/Sheets when the export
    // is opened. Prefixing with a single quote forces it to be treated as text.
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const header = columns.map((c) => escape(c.label)).join(",");
  const lines = rows.map((r) => columns.map((c) => escape(c.value(r))).join(","));
  return [header, ...lines].join("\r\n");
}

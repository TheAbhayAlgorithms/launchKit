const FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell and neutralizes spreadsheet formula injection
 * by prefixing leading `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  let str = typeof value === "object" ? JSON.stringify(value) : String(value);

  if (FORMULA_PREFIX_PATTERN.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export interface AuditCsvRow {
  id: string;
  createdAt: Date;
  action: string;
  actorId: string | null;
  targetType: string;
  targetId: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * Formats audit log rows into a formula-injection-safe CSV document.
 */
export function formatAuditLogsCsv(rows: AuditCsvRow[]): string {
  const header = [
    "id",
    "created_at",
    "action",
    "actor_id",
    "target_type",
    "target_id",
    "ip_address",
    "metadata",
  ].join(",");

  const lines = rows.map((row) =>
    [
      escapeCsvCell(row.id),
      escapeCsvCell(row.createdAt.toISOString()),
      escapeCsvCell(row.action),
      escapeCsvCell(row.actorId),
      escapeCsvCell(row.targetType),
      escapeCsvCell(row.targetId),
      escapeCsvCell(row.ipAddress),
      escapeCsvCell(row.metadata),
    ].join(",")
  );

  return [header, ...lines].join("\n");
}

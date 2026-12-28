const FORMULA_TRIGGER_PATTERN = /^[=+\-@\t\r]/;
const CSV_QUOTE_TRIGGER_PATTERN = /[",\r\n]/;
const UTF8_BOM = "\uFEFF";

export type DepositCsvRow = {
  date: string;
  goalName: string;
  amount: number | string;
  note: string | null;
};

/**
 * Neutralizes spreadsheet formula injection (CSV injection) by prefixing
 * leading formula trigger characters with a single quote.
 */
export function sanitizeCsvText(value: string): string {
  if (FORMULA_TRIGGER_PATTERN.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Escapes a single CSV field according to RFC 4180.
 */
export function escapeCsvField(value: string): string {
  if (CSV_QUOTE_TRIGGER_PATTERN.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function formatNumericAmount(value: number | string): string {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(2) : "0.00";
}

/**
 * Builds an RFC 4180 compliant CSV string with UTF-8 BOM and formula-injection
 * protection for user-entered text fields.
 */
export function buildDepositsCsv(rows: DepositCsvRow[]): string {
  const headers = ["Date", "Goal", "Amount (INR)", "Note"];
  const lines: string[] = [headers.map(escapeCsvField).join(",")];

  for (const row of rows) {
    const safeDate = escapeCsvField(row.date);
    const safeGoal = escapeCsvField(sanitizeCsvText(row.goalName));
    const safeAmount = escapeCsvField(formatNumericAmount(row.amount));
    const safeNote = escapeCsvField(sanitizeCsvText(row.note ?? ""));

    lines.push([safeDate, safeGoal, safeAmount, safeNote].join(","));
  }

  return `${UTF8_BOM}${lines.join("\r\n")}`;
}

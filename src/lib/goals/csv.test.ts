import { describe, expect, it } from "vitest";
import {
  buildDepositsCsv,
  escapeCsvField,
  sanitizeCsvText,
  type DepositCsvRow,
} from "@/lib/goals/csv";

describe("sanitizeCsvText", () => {
  it("leaves normal text and empty strings unchanged", () => {
    expect(sanitizeCsvText("Emergency Fund")).toBe("Emergency Fund");
    expect(sanitizeCsvText("")).toBe("");
  });

  it("prefixes leading formula trigger characters with a single quote", () => {
    expect(sanitizeCsvText("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(sanitizeCsvText("+100")).toBe("'+100");
    expect(sanitizeCsvText("-50")).toBe("'-50");
    expect(sanitizeCsvText("@user")).toBe("'@user");
    expect(sanitizeCsvText("\tindented")).toBe("'\tindented");
    expect(sanitizeCsvText("\rcarriage")).toBe("'\rcarriage");
  });

  it("does not prefix trigger characters in the middle of text", () => {
    expect(sanitizeCsvText("Savings + Interest = Growth")).toBe(
      "Savings + Interest = Growth"
    );
  });
});

describe("escapeCsvField", () => {
  it("leaves plain text unchanged", () => {
    expect(escapeCsvField("Emergency Fund")).toBe("Emergency Fund");
  });

  it("quotes fields containing commas", () => {
    expect(escapeCsvField("Rent, Food")).toBe('"Rent, Food"');
  });

  it("doubles internal double quotes and wraps the field in quotes", () => {
    expect(escapeCsvField('Say "Hi"')).toBe('"Say ""Hi"""');
  });

  it("quotes fields containing newlines or carriage returns", () => {
    expect(escapeCsvField("Line 1\nLine 2")).toBe('"Line 1\nLine 2"');
    expect(escapeCsvField("Line 1\rLine 2")).toBe('"Line 1\rLine 2"');
    expect(escapeCsvField("Line 1\r\nLine 2")).toBe('"Line 1\r\nLine 2"');
  });
});

describe("buildDepositsCsv", () => {
  it("returns BOM and header row when given an empty array", () => {
    expect(buildDepositsCsv([])).toBe("\uFEFFDate,Goal,Amount (INR),Note");
  });

  it("formats a single row with headers, BOM, CRLF, two-decimal amount, and empty null note", () => {
    const rows: DepositCsvRow[] = [
      {
        date: "2026-04-15",
        goalName: "Emergency Fund",
        amount: 1500,
        note: null,
      },
    ];

    expect(buildDepositsCsv(rows)).toBe(
      "\uFEFFDate,Goal,Amount (INR),Note\r\n2026-04-15,Emergency Fund,1500.00,"
    );
  });

  it("formats numeric string amounts to two decimal places", () => {
    const rows: DepositCsvRow[] = [
      {
        date: "2026-04-16",
        goalName: "School Fees",
        amount: "250.5",
        note: "April deposit",
      },
    ];

    expect(buildDepositsCsv(rows)).toBe(
      "\uFEFFDate,Goal,Amount (INR),Note\r\n2026-04-16,School Fees,250.50,April deposit"
    );
  });

  it("falls back to 0.00 for invalid amount strings", () => {
    const rows: DepositCsvRow[] = [
      {
        date: "2026-04-17",
        goalName: "Travel",
        amount: "not-a-number",
        note: "Test",
      },
    ];

    expect(buildDepositsCsv(rows)).toBe(
      "\uFEFFDate,Goal,Amount (INR),Note\r\n2026-04-17,Travel,0.00,Test"
    );
  });

  it("applies formula-injection sanitization and CSV escaping together for goalName and note", () => {
    const rows: DepositCsvRow[] = [
      {
        date: "2026-04-18",
        goalName: '=cmd, "test"',
        amount: 100,
        note: '+100, "bonus"\nnote',
      },
    ];

    expect(buildDepositsCsv(rows)).toBe(
      '\uFEFFDate,Goal,Amount (INR),Note\r\n2026-04-18,"\'=cmd, ""test""",100.00,"\'+100, ""bonus""\nnote"'
    );
  });
});

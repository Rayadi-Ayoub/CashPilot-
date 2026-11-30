import { describe, expect, it } from "vitest";
import { decimalToNumber, formatPrometheus, isMetricsRequestAuthorized } from "@/lib/metrics";

describe("formatPrometheus", () => {
  it("writes HELP, TYPE and samples with labels", () => {
    const text = formatPrometheus([
      {
        name: "cashpilot_invoices",
        help: "Number of invoices by status",
        type: "gauge",
        samples: [
          { labels: { status: "DRAFT" }, value: 2 },
          { labels: { status: "VALIDATED" }, value: 5 },
        ],
      },
    ]);

    expect(text).toBe(
      [
        "# HELP cashpilot_invoices Number of invoices by status",
        "# TYPE cashpilot_invoices gauge",
        'cashpilot_invoices{status="DRAFT"} 2',
        'cashpilot_invoices{status="VALIDATED"} 5',
        "",
      ].join("\n")
    );
  });

  it("escapes quotes, backslashes and new lines in label values", () => {
    const text = formatPrometheus([
      { name: "m", help: "h", type: "gauge", samples: [{ labels: { l: 'a"b\\c\nd' }, value: 1 }] },
    ]);
    expect(text).toContain('m{l="a\\"b\\\\c\\nd"} 1');
  });

  it("writes NaN and infinities the Prometheus way", () => {
    const text = formatPrometheus([
      {
        name: "m",
        help: "h",
        type: "gauge",
        samples: [{ value: Number.NaN }, { value: Infinity }, { value: -Infinity }],
      },
    ]);
    expect(text).toContain("m NaN\nm +Inf\nm -Inf\n");
  });

  it("rejects invalid metric and label names", () => {
    expect(() => formatPrometheus([{ name: "bad-name", help: "h", type: "gauge", samples: [] }])).toThrow();
    expect(() =>
      formatPrometheus([{ name: "ok", help: "h", type: "gauge", samples: [{ labels: { "bad-label": "x" }, value: 1 }] }])
    ).toThrow();
  });
});

describe("isMetricsRequestAuthorized", () => {
  it("accepts the exact bearer token", () => {
    expect(isMetricsRequestAuthorized("Bearer secret-token-123", "secret-token-123")).toBe(true);
  });

  it("refuses a missing, wrong or differently sized token", () => {
    expect(isMetricsRequestAuthorized(null, "secret-token-123")).toBe(false);
    expect(isMetricsRequestAuthorized("Bearer wrong-token-123", "secret-token-123")).toBe(false);
    expect(isMetricsRequestAuthorized("Bearer short", "secret-token-123")).toBe(false);
    expect(isMetricsRequestAuthorized("secret-token-123", "secret-token-123")).toBe(false);
  });

  it("refuses everything when no token is configured", () => {
    expect(isMetricsRequestAuthorized("Bearer anything", undefined)).toBe(false);
    expect(isMetricsRequestAuthorized("Bearer ", "")).toBe(false);
  });
});

describe("decimalToNumber", () => {
  it("converts Decimal-like values and null", () => {
    expect(decimalToNumber({ toString: () => "1250.500" })).toBe(1250.5);
    expect(decimalToNumber(null)).toBe(0);
    expect(decimalToNumber(undefined)).toBe(0);
    expect(decimalToNumber({ toString: () => "not a number" })).toBe(0);
  });
});

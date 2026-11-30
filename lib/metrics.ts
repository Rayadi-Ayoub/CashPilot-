import { timingSafeEqual } from "node:crypto";

export type MetricType = "gauge" | "counter";

export type MetricSample = {
  labels?: Record<string, string>;
  value: number;
};

export type Metric = {
  name: string;
  help: string;
  type: MetricType;
  samples: MetricSample[];
};

const METRIC_NAME = /^[a-zA-Z_:][a-zA-Z0-9_:]*$/;
const LABEL_NAME = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function escapeHelp(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n");
}

function escapeLabelValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/"/g, '\\"');
}

function formatValue(value: number): string {
  if (Number.isNaN(value)) return "NaN";
  if (value === Infinity) return "+Inf";
  if (value === -Infinity) return "-Inf";
  return String(value);
}

/** Serialise metrics in the Prometheus text exposition format (version 0.0.4). */
export function formatPrometheus(metrics: Metric[]): string {
  const lines: string[] = [];

  for (const metric of metrics) {
    if (!METRIC_NAME.test(metric.name)) {
      throw new Error(`Invalid metric name: ${metric.name}`);
    }
    lines.push(`# HELP ${metric.name} ${escapeHelp(metric.help)}`);
    lines.push(`# TYPE ${metric.name} ${metric.type}`);

    for (const sample of metric.samples) {
      const entries = Object.entries(sample.labels ?? {});
      for (const [label] of entries) {
        if (!LABEL_NAME.test(label)) throw new Error(`Invalid label name: ${label}`);
      }
      const labels = entries.length
        ? `{${entries.map(([key, value]) => `${key}="${escapeLabelValue(value)}"`).join(",")}}`
        : "";
      lines.push(`${metric.name}${labels} ${formatValue(sample.value)}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

/**
 * Checks the "Authorization: Bearer <token>" header against METRICS_TOKEN
 * using a constant-time comparison.
 */
export function isMetricsRequestAuthorized(
  authorization: string | null,
  token: string | undefined
): boolean {
  if (!token) return false;
  if (!authorization) return false;

  const received = Buffer.from(authorization);
  const expected = Buffer.from(`Bearer ${token}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/** Converts a Prisma Decimal (or null) into a plain number for metrics. */
export function decimalToNumber(value: { toString(): string } | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = Number(value.toString());
  return Number.isFinite(parsed) ? parsed : 0;
}

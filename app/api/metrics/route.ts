import { NextResponse } from "next/server";
import { ExpenseStatus, InvoiceStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { decimalToNumber, formatPrometheus, isMetricsRequestAuthorized, type Metric } from "@/lib/metrics";

export const dynamic = "force-dynamic";

/**
 * Prometheus endpoint scraped by Prometheus / Grafana.
 * Protected by a bearer token (METRICS_TOKEN): the figures are aggregated
 * business data and must not be public.
 */
export async function GET(request: Request) {
  const token = process.env.METRICS_TOKEN;

  if (!token) {
    return NextResponse.json({ error: "Metrics disabled: METRICS_TOKEN is not set" }, { status: 404 });
  }
  if (!isMetricsRequestAuthorized(request.headers.get("authorization"), token)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const metrics: Metric[] = [];
  const started = performance.now();
  let databaseUp = 1;

  try {
    const [companies, users, invoices, expenses, payments, auditEntries] = await Promise.all([
      db.company.count(),
      db.user.count(),
      db.invoice.groupBy({ by: ["status"], _count: { _all: true }, _sum: { total: true } }),
      db.expense.groupBy({ by: ["status"], _count: { _all: true }, _sum: { amount: true } }),
      db.payment.aggregate({ _count: { _all: true }, _sum: { amount: true } }),
      db.auditLog.count(),
    ]);

    const invoiceRows = Object.values(InvoiceStatus).map((status) => {
      const row = invoices.find((item) => item.status === status);
      return { status, count: row?._count._all ?? 0, amount: decimalToNumber(row?._sum.total) };
    });
    const expenseRows = Object.values(ExpenseStatus).map((status) => {
      const row = expenses.find((item) => item.status === status);
      return { status, count: row?._count._all ?? 0, amount: decimalToNumber(row?._sum.amount) };
    });

    metrics.push(
      { name: "cashpilot_companies", help: "Number of companies", type: "gauge", samples: [{ value: companies }] },
      { name: "cashpilot_users", help: "Number of user accounts", type: "gauge", samples: [{ value: users }] },
      {
        name: "cashpilot_invoices",
        help: "Number of invoices by status",
        type: "gauge",
        samples: invoiceRows.map((row) => ({ labels: { status: row.status }, value: row.count })),
      },
      {
        name: "cashpilot_invoices_amount_tnd",
        help: "Total invoiced amount (TND) by status",
        type: "gauge",
        samples: invoiceRows.map((row) => ({ labels: { status: row.status }, value: row.amount })),
      },
      {
        name: "cashpilot_expenses",
        help: "Number of expenses by status",
        type: "gauge",
        samples: expenseRows.map((row) => ({ labels: { status: row.status }, value: row.count })),
      },
      {
        name: "cashpilot_expenses_amount_tnd",
        help: "Total expense amount (TND) by status",
        type: "gauge",
        samples: expenseRows.map((row) => ({ labels: { status: row.status }, value: row.amount })),
      },
      { name: "cashpilot_payments", help: "Number of recorded payments", type: "gauge", samples: [{ value: payments._count._all }] },
      {
        name: "cashpilot_payments_amount_tnd",
        help: "Total amount collected (TND)",
        type: "gauge",
        samples: [{ value: decimalToNumber(payments._sum.amount) }],
      },
      { name: "cashpilot_audit_log_entries", help: "Number of audit log entries", type: "gauge", samples: [{ value: auditEntries }] }
    );
  } catch {
    databaseUp = 0;
  }

  const memory = process.memoryUsage();
  metrics.push(
    { name: "cashpilot_up", help: "Application is running", type: "gauge", samples: [{ value: 1 }] },
    { name: "cashpilot_database_up", help: "Database reachable (1) or not (0)", type: "gauge", samples: [{ value: databaseUp }] },
    {
      name: "cashpilot_metrics_collect_seconds",
      help: "Time spent querying the database for this scrape",
      type: "gauge",
      samples: [{ value: (performance.now() - started) / 1000 }],
    },
    { name: "process_uptime_seconds", help: "Process uptime in seconds", type: "gauge", samples: [{ value: process.uptime() }] },
    { name: "process_resident_memory_bytes", help: "Resident memory size in bytes", type: "gauge", samples: [{ value: memory.rss }] },
    { name: "nodejs_heap_used_bytes", help: "V8 heap used in bytes", type: "gauge", samples: [{ value: memory.heapUsed }] }
  );

  return new NextResponse(formatPrometheus(metrics), {
    headers: {
      "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

const WORKFLOWS = {
  "6a1f0222c33c4b68d5863cfa": "welcome",
  "6a1f0290c33c4b68d5863cfd": "abandoned_cart",
  "6a1f0293c33c4b68d5863d01": "abandoned_checkout",
  "6af1b74a2608061606dc65df": "back_in_stock",
} as const;
const METRICS = ["sent", "failed", "openedUnique", "clickedUnique", "markedAsSpamUnique", "unsubscribedUnique"] as const;
const ALIAS = "automation-email";
const HOUR = 60 * 60 * 1000;
const HOURS = 48;
type Workflow = (typeof WORKFLOWS)[keyof typeof WORKFLOWS];
type Failure = "credentials" | "limited" | "request" | "provider" | "network" | "invalid_response";
type Row = { hour: string; workflow: Workflow } & Record<(typeof METRICS)[number], number>;
type Result = { status: "ok"; rows: Row[] } | { status: Failure };
type Window = { from: string; to: string };

export function completedHours(now: Date): Window {
  const end = Math.floor(now.getTime() / HOUR) * HOUR;
  return { from: new Date(end - HOURS * HOUR).toISOString(), to: new Date(end).toISOString() };
}

export function buildOmnisendReport(window: Window) {
  return { queries: [{
    alias: ALIAS,
    metrics: METRICS.map(name => ({ name })),
    dimensions: [{ name: "timestamp", granularity: "hour" }, { name: "marketingActivityID" }],
    dateRange: { interval: "custom", ...window },
    filters: [
      { name: "marketingActivityType", operator: "in", values: ["Automation"] },
      { name: "messageChannel", operator: "in", values: ["Email"] },
      { name: "marketingActivityID", operator: "in", values: Object.keys(WORKFLOWS) },
    ],
  }] };
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function parseRows(payload: unknown, window: Window): Row[] | null {
  const reports = record(payload)?.reports;
  if (!Array.isArray(reports) || reports.length !== 1) return null;
  const report = record(reports[0]);
  const incoming = report?.rows;
  if (report?.alias !== ALIAS || !Array.isArray(incoming) || incoming.length > HOURS * Object.keys(WORKFLOWS).length) return null;
  const rows: Row[] = [];
  const seen = new Set<string>();
  for (const candidate of incoming) {
    const row = record(candidate);
    const id = row?.marketingActivityID;
    const time = row?.timestamp;
    if (!row || typeof id !== "string" || !Object.hasOwn(WORKFLOWS, id) || typeof time !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:00:00(?:\.000)?Z$/.test(time)) return null;
    const millis = Date.parse(time);
    if (!Number.isFinite(millis) || millis < Date.parse(window.from) || millis >= Date.parse(window.to)) return null;
    const hour = new Date(millis).toISOString();
    if (hour.replace(".000Z", "Z") !== time.replace(".000Z", "Z")) return null;
    const workflow = WORKFLOWS[id as keyof typeof WORKFLOWS];
    const rowKey = `${hour}/${workflow}`;
    if (seen.has(rowKey)) return null;
    seen.add(rowKey);
    const counts = {} as Record<(typeof METRICS)[number], number>;
    for (const metric of METRICS) {
      const n = row[metric];
      if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0) return null;
      counts[metric] = n;
    }
    rows.push({ hour, workflow, ...counts });
  }
  return rows.sort((a, b) => a.hour.localeCompare(b.hour) || a.workflow.localeCompare(b.workflow));
}

export async function collectOmnisendReport(apiKey: string, window: Window, request = fetch): Promise<Result> {
  let response: Response;
  try {
    response = await request("https://api.omnisend.com/api/analytics/reports", {
      method: "POST",
      headers: {
        Authorization: `Omnisend-API-Key ${apiKey}`,
        "Omnisend-Version": "2026-03-15",
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(buildOmnisendReport(window)),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { status: "network" };
  }
  if (response.status === 401 || response.status === 403) return { status: "credentials" };
  if (response.status === 429) return { status: "limited" };
  if (!response.ok) return { status: response.status >= 500 ? "provider" : "request" };
  try {
    const rows = parseRows(await response.json(), window);
    return rows ? { status: "ok", rows } : { status: "invalid_response" };
  } catch {
    return { status: "invalid_response" };
  }
}

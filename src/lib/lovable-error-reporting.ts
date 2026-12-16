type LovableErrorOptions = {
  mechanism?: "manual" | "onerror" | "unhandledrejection" | "react_error_boundary";
  handled?: boolean;
  severity?: "error" | "warning" | "info";
};

type LovableEvents = {
  track?: (event: string, properties?: Record<string, unknown>) => string | null;
  captureException?: (
    error: unknown,
    context?: Record<string, unknown>,
    options?: LovableErrorOptions,
  ) => void;
};

declare global {
  interface Window {
    __lovableEvents?: LovableEvents;
    __lovableReportRuntimeError?: (payload: {
      message: string;
      stack?: string;
      filename?: string;
    }) => void;
  }
}

/**
 * Error telemetry must never carry invoice content. Production sends only an allowlisted
 * classification (error name, app error code, HTTP status); development additionally sends a
 * scrubbed message and stack frames so preview errors stay debuggable.
 */
export interface SafeErrorReport {
  name: string;
  message: string;
  stack?: string;
}

const MAX_MESSAGE_LENGTH = 300;
const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,59}$/;
const SAFE_CODE = /^[A-Z][A-Z0-9_]{1,59}$/;

const SCRUBBERS: Array<[RegExp, string]> = [
  [/<!\[CDATA\[[\s\S]*?\]\]>/g, "[xml]"],
  [/<[^<>]{1,2000}>/g, "[xml]"],
  [/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, "[daten]"],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[e-mail]"],
  [/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]){11,30}\b/g, "[iban]"],
  [/"[^"\n]*"|'[^'\n]*'|„[^“\n]*“|«[^»\n]*»|`[^`\n]*`/g, "[text]"],
  [/[€$£]\s?-?\d[\d.,]*|-?\d[\d.,]*\s?(?:€|EUR\b)/gi, "[betrag]"],
  [/\b\d[\d ./-]{4,}\d\b/g, "[zahl]"],
];

export function scrubMessage(value: string): string {
  let out = value;
  for (const [pattern, replacement] of SCRUBBERS) out = out.replace(pattern, replacement);
  return out.length > MAX_MESSAGE_LENGTH ? `${out.slice(0, MAX_MESSAGE_LENGTH)}…` : out;
}

/** Keeps only stack frame lines (no message line) with query strings removed. */
function scrubStack(stack: string | undefined): string | undefined {
  if (!stack) return undefined;
  const frames = stack.split("\n")
    .filter((line) => /^\s+at\s/.test(line) || /^[\w$.<>]*@\S+:\d+:\d+$/.test(line.trim()))
    .slice(0, 25)
    .map((line) => line.replace(/\?[^\s):]*/g, ""));
  return frames.length ? frames.join("\n") : undefined;
}

function classify(error: unknown): { name: string; code?: string; status?: number } {
  if (typeof Response !== "undefined" && error instanceof Response) return { name: "Response", status: error.status };
  const raw = (error ?? {}) as { name?: unknown; code?: unknown; status?: unknown };
  const name = typeof raw.name === "string" && SAFE_NAME.test(raw.name) ? raw.name : error instanceof Error ? "Error" : typeof error;
  const code = typeof raw.code === "string" && SAFE_CODE.test(raw.code) ? raw.code : undefined;
  const status = typeof raw.status === "number" && Number.isInteger(raw.status) && raw.status >= 100 && raw.status < 600 ? raw.status : undefined;
  return { name, ...(code ? { code } : {}), ...(status ? { status } : {}) };
}

function rawMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  const { message } = (error ?? {}) as { message?: unknown };
  return typeof message === "string" ? message : "";
}

export function buildSafeErrorReport(error: unknown, options: { dev: boolean }): SafeErrorReport {
  const { name, code, status } = classify(error);
  const label = [name, code, status !== undefined ? `HTTP ${status}` : undefined].filter(Boolean).join(" · ");
  if (!options.dev) return { name, message: label };
  const detail = scrubMessage(rawMessage(error));
  const stack = scrubStack(error instanceof Error ? error.stack : undefined);
  return { name, message: detail ? `${label}: ${detail}` : label, ...(stack ? { stack } : {}) };
}

export function reportLovableError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const dev = import.meta.env.DEV;
  const report = buildSafeErrorReport(error, { dev });
  const safeError = new Error(report.message);
  safeError.name = report.name;
  safeError.stack = report.stack ? `${report.name}: ${report.message}\n${report.stack}` : `${report.name}: ${report.message}`;
  const boundary = typeof context["boundary"] === "string" && SAFE_NAME.test(context["boundary"]) ? context["boundary"] : undefined;
  window.__lovableEvents?.captureException?.(
    safeError,
    {
      source: "react_error_boundary",
      route: window.location.pathname,
      ...(boundary ? { boundary } : {}),
    },
    { mechanism: "react_error_boundary", handled: false, severity: "error" },
  );
  // Prod React does not rethrow boundary-caught errors to window.onerror; this hook exists only
  // inside the editor preview, so it receives the scrubbed development report only.
  if (dev) {
    window.__lovableReportRuntimeError?.({
      message: report.message,
      ...(report.stack ? { stack: report.stack } : {}),
      filename: window.location.pathname,
    });
  }
}

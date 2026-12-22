import type { IncomingMessage } from 'node:http';

export type LogSeverity = 'INFO' | 'WARNING' | 'ERROR';

function shouldLogJson(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.LOG_FORMAT === 'json';
}

export function extractTraceFields(
  req: IncomingMessage,
  project?: string,
): Record<string, string> {
  const header = req.headers['x-cloud-trace-context'];
  const raw = Array.isArray(header) ? header[0] : header;
  if (!raw || typeof raw !== 'string') return {};

  const match = raw.trim().match(/^([a-fA-F0-9]+)(?:\/(\d+))?/);
  if (!match) return {};

  const traceId = match[1];
  const spanId = match[2];
  const resolvedProject =
    project || process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || '';

  if (resolvedProject) {
    return spanId
      ? {
          'logging.googleapis.com/trace': `projects/${resolvedProject}/traces/${traceId}`,
          'logging.googleapis.com/spanId': spanId,
        }
      : {
          'logging.googleapis.com/trace': `projects/${resolvedProject}/traces/${traceId}`,
        };
  }

  return spanId ? { traceId, spanId } : { traceId };
}

export function log(
  severity: LogSeverity,
  message: string,
  fields: Record<string, unknown> = {},
): void {
  if (shouldLogJson()) {
    const entry = JSON.stringify({
      severity,
      message,
      timestamp: new Date().toISOString(),
      ...fields,
    });
    if (severity === 'ERROR') {
      process.stderr.write(`${entry}\n`);
    } else {
      process.stdout.write(`${entry}\n`);
    }
    return;
  }

  const hasFields = Object.keys(fields).length > 0;
  if (severity === 'ERROR') {
    if (hasFields) {
      console.error(`[${severity}] ${message}`, fields);
    } else {
      console.error(`[${severity}] ${message}`);
    }
  } else if (severity === 'WARNING') {
    if (hasFields) {
      console.warn(`[${severity}] ${message}`, fields);
    } else {
      console.warn(`[${severity}] ${message}`);
    }
  } else if (hasFields) {
    console.log(`[${severity}] ${message}`, fields);
  } else {
    console.log(`[${severity}] ${message}`);
  }
}

/**
 * Application logging that never writes PII. Pass only operational metadata
 * such as event names, record ids, and outcome codes.
 */
export function logInfo(event: string, metadata?: Record<string, string | number | boolean | null>) {
  console.info(JSON.stringify({ level: "info", event, ...metadata }));
}

export function logError(event: string, metadata?: Record<string, string | number | boolean | null>) {
  console.error(JSON.stringify({ level: "error", event, ...metadata }));
}

import { env } from '../config/env.js';

function redactSecrets(value: string): string {
  if (env.GROQ_API_KEY && env.GROQ_API_KEY.length > 6) {
    return value.split(env.GROQ_API_KEY).join('[REDACTED_GROQ_KEY]');
  }
  return value;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    const line = `[INFO] ${new Date().toISOString()} - ${redactSecrets(message)}`;
    if (meta) {
      console.log(line, JSON.stringify(meta));
    } else {
      console.log(line);
    }
  },
  warn(message: string, meta?: Record<string, unknown>) {
    const line = `[WARN] ${new Date().toISOString()} - ${redactSecrets(message)}`;
    if (meta) {
      console.warn(line, JSON.stringify(meta));
    } else {
      console.warn(line);
    }
  },
  error(message: string, err?: unknown) {
    const msg = err instanceof Error ? err.message : String(err ?? '');
    console.error(
      `[ERROR] ${new Date().toISOString()} - ${redactSecrets(message)}`,
      msg ? redactSecrets(msg) : ''
    );
  },
};

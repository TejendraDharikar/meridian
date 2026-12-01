import type { PoolConfig } from "pg";

const DEFAULT_POSTGRES_PORT = 5432;
/**
 * Long enough for a hosted database that sleeps when idle (Neon) to wake on the first query, which
 * usually takes well under a second; short enough that /readyz still answers when it is down.
 */
export const CONNECT_TIMEOUT_MS = 10_000;

export interface PgPoolOptions {
  /** Use TLS and verify the server against the system's trusted CAs (Neon and most hosts). */
  tls?: boolean | undefined;
  /**
   * PEM certificate of a private CA, for hosts that sign with their own (such as Aiven). Implies
   * TLS, verified against this CA instead of the system's.
   */
  caCert?: string | undefined;
}

function tlsSettings({ tls, caCert }: PgPoolOptions): Pick<PoolConfig, "ssl"> {
  if (caCert) return { ssl: { ca: caCert, rejectUnauthorized: true } };
  if (tls) return { ssl: { rejectUnauthorized: true } };
  return {};
}

/**
 * Turns a `postgresql://user:pass@host:port/db` URL into pool settings. The URL is read by hand,
 * rather than passed to the driver whole, so TLS is decided only by the options: a `sslmode` left
 * in the URL can neither weaken nor override them. Without TLS options the connection is plain,
 * which is only for local Docker.
 */
export function toPgPoolConfig(databaseUrl: string, options: PgPoolOptions = {}): PoolConfig {
  const url = new URL(databaseUrl);
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : DEFAULT_POSTGRES_PORT,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, "")),
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    ...tlsSettings(options),
  };
}

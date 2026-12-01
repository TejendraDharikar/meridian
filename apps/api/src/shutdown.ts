import type { Server } from "node:http";
import type { Logger } from "pino";

const SHUTDOWN_SIGNALS = ["SIGTERM", "SIGINT"] as const;
const EXIT_CODE_SUCCESS = 0;
const EXIT_CODE_FAILURE = 1;

interface GracefulShutdownOptions {
  server: Server;
  logger: Logger;
  timeoutMs: number;
  /** Releases resources (such as the database pool) after in-flight requests finish. */
  releaseResources: () => Promise<void>;
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
    server.closeIdleConnections();
  });
}

/**
 * On SIGTERM/SIGINT, stop accepting connections, let in-flight requests finish, then release resources.
 * Forces exit after `timeoutMs` so a stuck request cannot block a deploy forever.
 */
export function registerGracefulShutdown(options: GracefulShutdownOptions): void {
  const { server, logger, timeoutMs, releaseResources } = options;
  let isShuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info({ signal }, "Shutting down");

    const forceExitTimer = setTimeout(() => {
      logger.error({ timeoutMs }, "Shutdown timed out, forcing exit");
      process.exit(EXIT_CODE_FAILURE);
    }, timeoutMs);
    forceExitTimer.unref();

    try {
      await closeServer(server);
      await releaseResources();
      logger.info("Shutdown complete");
      process.exit(EXIT_CODE_SUCCESS);
    } catch (error) {
      logger.error({ err: error }, "Error during shutdown");
      process.exit(EXIT_CODE_FAILURE);
    }
  };

  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, (received) => void shutdown(received));
  }
}

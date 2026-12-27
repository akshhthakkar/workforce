import pino from "pino";
import type { Logger as PinoLogger, LoggerOptions } from "pino";
import type { LogLevel } from "../config/env";

const PINO_LEVELS: Readonly<Record<LogLevel, string>> = {
  fatal: "fatal",
  error: "error",
  warn: "warn",
  info: "info",
  debug: "debug",
  trace: "trace",
};

/**
 * Creates the app logger. Log lines carry request IDs only — never personal
 * data, bank numbers or secrets (AGENTS.md invariant 6).
 */
export function createLogger(level: LogLevel): PinoLogger {
  const options: LoggerOptions = { level: PINO_LEVELS[level], base: undefined };
  return pino(options);
}

export type Logger = PinoLogger;

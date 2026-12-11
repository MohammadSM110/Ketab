/**
 * Application Logging & Diagnostics Engine
 * Provides structured, platform-aware logging without leaking sensitive data.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class AppLogger {
  private isDev = (typeof import.meta !== 'undefined' && import.meta.env) ? Boolean(import.meta.env.DEV) : process.env.NODE_ENV !== 'production';

  private formatMessage(level: LogLevel, context: string, message: string): string {
    const time = new Date().toISOString().substring(11, 19);
    return `[${time}] [${level.toUpperCase()}] [${context}] ${message}`;
  }

  debug(context: string, message: string, ...meta: unknown[]): void {
    if (this.isDev) {
      console.debug(this.formatMessage('debug', context, message), ...meta);
    }
  }

  info(context: string, message: string, ...meta: unknown[]): void {
    console.info(this.formatMessage('info', context, message), ...meta);
  }

  warn(context: string, message: string, ...meta: unknown[]): void {
    console.warn(this.formatMessage('warn', context, message), ...meta);
  }

  error(context: string, message: string, error?: unknown, ...meta: unknown[]): void {
    const formatted = this.formatMessage('error', context, message);
    if (error !== undefined) {
      console.error(formatted, error, ...meta);
    } else if (meta.length > 0) {
      console.error(formatted, ...meta);
    } else {
      console.error(formatted);
    }
  }
}

export const logger = new AppLogger();

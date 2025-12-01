import path from 'path';
import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

export interface LoggerConfig {
  level: string;
  logDir: string;
}

export interface ErrorLogData {
  url?: string;
  method?: string;
  status?: number;
  message: string;
  stack?: string;
  timestamp?: string;
}

class Logger {
  private logger: winston.Logger;
  private errorLogger: winston.Logger;

  constructor(config: LoggerConfig) {
    const { level, logDir } = config;

    // Ensure logs directory exists
    const logsPath = path.resolve(logDir);

    // Main application logger
    this.logger = winston.createLogger({
      level,
      format: winston.format.combine(
        winston.format.timestamp({
          format: 'YYYY-MM-DD HH:mm:ss',
        }),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      transports: [
        // Console transport for development
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple(),
            winston.format.printf(({ timestamp, level, message, ...meta }) => {
              return `${timestamp} [${level}]: ${message} ${
                Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''
              }`;
            })
          ),
        }),
        // File transport for all logs
        new DailyRotateFile({
          filename: path.join(logsPath, 'application-%DATE%.log'),
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '14d',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        }),
      ],
    });

    // Dedicated error logger with custom format
    this.errorLogger = winston.createLogger({
      level: 'error',
      format: winston.format.combine(
        winston.format.timestamp({
          format: 'YYYY-MM-DD HH:mm:ss',
        }),
        winston.format.printf(info => {
          const { timestamp, url, method, status, message, stack } = info;
          return `[${timestamp}]\nURL: ${url || 'N/A'}\nMethod: ${
            method || 'N/A'
          }\nStatus: ${status || 'N/A'}\nMessage: ${message}\nStack: ${
            stack || 'N/A'
          }\n\n`;
        })
      ),
      transports: [
        new DailyRotateFile({
          filename: path.join(logsPath, '%DATE%.log'),
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '30d',
        }),
      ],
    });
  }

  info(message: string, meta?: unknown): void {
    this.logger.info(message, meta);
  }

  warn(message: string, meta?: unknown): void {
    this.logger.warn(message, meta);
  }

  error(message: string, meta?: unknown): void {
    this.logger.error(message, meta);
  }

  debug(message: string, meta?: unknown): void {
    this.logger.debug(message, meta);
  }

  /**
   * Log error with specific format for debugging
   */
  logError(errorData: ErrorLogData): void {
    const logData = {
      ...errorData,
    };

    this.errorLogger.error(logData);
  }

  /**
   * Get the underlying winston logger instance
   */
  getLogger(): winston.Logger {
    return this.logger;
  }
}

// Create and export singleton instance
const config: LoggerConfig = {
  level: process.env.LOG_LEVEL || 'info',
  logDir: process.env.LOG_DIR || 'logs',
};

export const logger = new Logger(config);
export default logger;

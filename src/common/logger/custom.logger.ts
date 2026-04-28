import { LoggerService } from '@nestjs/common';
const winston = require('winston');
const { splat, combine, timestamp, label, printf, simple } = winston.format;

var dateFormat = () => {
  return new Date().toISOString();
};

export class SignalingLogger implements LoggerService {
  private log_data;
  private logger;

  constructor() {
    this.log_data = null;
    const logger = winston.createLogger({
      transports: [new winston.transports.Console()],
      format: winston.format.combine(
        winston.format.printf((info) => {
          let message = {
            timestamp: dateFormat(),
            class: info.class,
            level: info.level.toUpperCase(),
            message: info.message.message ? info.message.message : info.message,
            unique_id: info.message.elogId,
            wsClientCount: info.message.clientConnectedCount,
            cameraCount: info.message.cameraConnectedCount,
            mobileCount: info.message.mobileConnectedCount,
          };
          return JSON.stringify(message);
        }),
      ),
    });
    this.logger = logger;
  }

  /**
   * Write a 'log' level log.
   */
  log(message: any, ...optionalParams: any[]) {
    this.logger.log('info', {
      message: message,
      class: optionalParams[0],
    });
  }

  /**
   * Write an 'error' level log.
   */
  error(message: any, ...optionalParams: any[]) {
    if (optionalParams[1]) {
      console.log(optionalParams[0]);
    }
    this.logger.log('error', {
      message: message,
      class: optionalParams[1] ? optionalParams[1] : optionalParams[0],
    });
  }

  /**
   * Write a 'warn' level log.
   */
  warn(message: any, ...optionalParams: any[]) {
    this.logger.log('warn', {
      message: message,
      class: optionalParams[0],
    });
  }

  /**
   * Write a 'debug' level log.
   */
  debug?(message: any, ...optionalParams: any[]) {
    this.logger.log('debug', {
      message: message,
      class: optionalParams[0],
    });
  }

  /**
   * Write a 'verbose' level log.
   */
  verbose?(message: any, ...optionalParams: any[]) {
    this.logger.log('debug', {
      message: message,
      class: optionalParams[0],
    });
  }
}

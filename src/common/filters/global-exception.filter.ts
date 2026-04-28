import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import { ElogID } from '../logger/custom.logger.constants';
import { KpiLogMetadata } from '../logger/custom.logger.kpi.logmetada';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const statusCode = exception.getStatus();
    this.logger.error(
      new KpiLogMetadata(exception.message, ElogID.GLOBAL_EXCEP_ERROR),
    );
    response.status(statusCode).json({
      errorCode: exception.errorCode,
      errorMessage: exception.errorMessage,
      description: exception.errorDescription,
      timestamp: new Date().toISOString(),
    });
  }
}

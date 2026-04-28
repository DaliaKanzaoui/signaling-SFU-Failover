import { HttpException, HttpStatus } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { ElogID } from '../logger/custom.logger.constants';
import { KpiLogMetadata } from '../logger/custom.logger.kpi.logmetada';

export class SourceNotFoundException extends HttpException {
  private readonly logger = new Logger(SourceNotFoundException.name);

  constructor(errorCode: number, errorMessage: string) {
    super({ errorCode, errorMessage }, HttpStatus.NOT_FOUND);
    this.logger.error(
      new KpiLogMetadata(errorMessage, ElogID.SRC_NOTFOUND_EXCEP_ERROR),
    );
  }
}

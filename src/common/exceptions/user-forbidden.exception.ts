import { HttpException, HttpStatus } from '@nestjs/common';
import { Logger } from '@nestjs/common';

export class UserForbiddenException extends HttpException {
  constructor(errorMessage: string) {
    super({ errorMessage }, HttpStatus.FORBIDDEN);
  }
}

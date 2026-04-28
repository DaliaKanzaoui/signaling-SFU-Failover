import { HttpModule } from '@nestjs/axios';
import { forwardRef, Module } from '@nestjs/common';
import { CammediatorConnector } from './cammediator-connector.service';

@Module({
  providers: [CammediatorConnector],
  exports: [CammediatorConnector],
  imports: [HttpModule],
})
export class CammediatorModule {}

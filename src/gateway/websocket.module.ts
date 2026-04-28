import { forwardRef, Module } from '@nestjs/common';
import { WebsocketGateway } from './websocket.gateway';
import { CammediatorModule } from 'src/cammediator-connector/cammediator-connector.module';

@Module({
  providers: [WebsocketGateway],
  exports: [WebsocketGateway],
  imports: [forwardRef(() => CammediatorModule)],
})
export class WebsocketModule {}

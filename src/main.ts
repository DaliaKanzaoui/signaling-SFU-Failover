import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { WssAdapter } from './wss.adapter';
import { SignalingLogger } from './common/logger/custom.logger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: new SignalingLogger(),
  });
  app.useWebSocketAdapter(
    new WssAdapter(app.get(ConfigService).get('WS_PORT')),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());
  await app.listen(app.get(ConfigService).get('PORT'));
}
bootstrap();

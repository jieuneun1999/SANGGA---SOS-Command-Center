import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { getLocalCorsOrigins } from './sos/sos.gateway.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.enableCors({ origin: getLocalCorsOrigins() });
  await app.listen(Number(process.env.PORT ?? 3000));
}
await bootstrap();

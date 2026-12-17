import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as path from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors();

  const publicDir = path.resolve(
    process.cwd(),
    'services',
    'sales-gateway',
    'public',
  );
  app.useStaticAssets(publicDir);

  const config = new DocumentBuilder()
    .setTitle('Sales Workflow Gateway API (SOA Lab 6)')
    .setDescription(
      'Dich vu Ket noi Quy trinh Ban hang (Orchestrator) giua Product (:3001), Order (:3002), Report (:3003)',
    )
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = Number(process.env.GATEWAY_PORT || 3000);
  await app.listen(port);
  console.log(`[Sales Gateway & Web UI] Running on http://localhost:${port}`);
  console.log(`[Sales Gateway] Swagger UI: http://localhost:${port}/api`);
}

bootstrap();

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle('Report Service API (SOA Lab 6)')
    .setDescription('Dich vu Bao cao & Thong ke Ban hang - Port 3003')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = Number(process.env.REPORT_SERVICE_PORT || 3003);
  await app.listen(port);
  console.log(`[Report Service] Running on http://localhost:${port}`);
  console.log(`[Report Service] Swagger UI: http://localhost:${port}/api`);
}

bootstrap();

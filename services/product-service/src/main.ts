import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle('Product Service API (SOA Lab 6)')
    .setDescription('Dich vu Quan ly San pham - Port 3001')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = Number(process.env.PRODUCT_SERVICE_PORT || 3001);
  await app.listen(port);
  console.log(`[Product Service] Running on http://localhost:${port}`);
  console.log(`[Product Service] Swagger UI: http://localhost:${port}/api`);
}

bootstrap();

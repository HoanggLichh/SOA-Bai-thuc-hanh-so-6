import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle('Order Service API (SOA Lab 6)')
    .setDescription('Dich vu Quan ly Don hang & Order Items - Port 3002')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = Number(process.env.ORDER_SERVICE_PORT || 3002);
  await app.listen(port);
  console.log(`[Order Service] Running on http://localhost:${port}`);
  console.log(`[Order Service] Swagger UI: http://localhost:${port}/api`);
}

bootstrap();

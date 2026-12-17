import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CheckoutWorkflowDto } from './dto/workflow.dto';
import { WorkflowService } from './workflow.service';

@ApiTags('Sales Workflow Gateway (Ket noi Quy trinh SOA Lab 6)')
@Controller('api/workflow')
export class WorkflowController {
  constructor(private readonly workflowService: WorkflowService) {}

  @Get('health')
  @ApiOperation({ summary: 'Kiem tra trang thai ket noi ca 3 microservice' })
  health() {
    return this.workflowService.checkHealth();
  }

  @Get('products')
  @ApiOperation({ summary: 'Lay danh sach san pham tu Product Service (:3001)' })
  getProducts() {
    return this.workflowService.getProducts();
  }

  @Get('orders')
  @ApiOperation({ summary: 'Lay danh sach don hang tu Order Service (:3002)' })
  getOrders() {
    return this.workflowService.getOrders();
  }

  @Post('checkout')
  @ApiOperation({
    summary:
      'Thuc thi quy trinh mua hang: GET /products -> POST /orders -> POST /order_items -> PUT /products/:id',
  })
  checkout(@Body() dto: CheckoutWorkflowDto) {
    return this.workflowService.checkout(dto);
  }

  @Put('orders/:id/complete')
  @ApiOperation({
    summary:
      'Hoan tat thanh toan/van chuyen & tao bao cao: PUT /orders/:id -> POST /reports/orders -> POST /reports/products',
  })
  completeOrder(@Param('id', ParseIntPipe) id: number) {
    return this.workflowService.completeOrderAndReport(id);
  }

  @Get('statistics')
  @ApiOperation({
    summary: 'Lay tong hop thong ke ban hang tu Report Service (:3003)',
  })
  getStatistics() {
    return this.workflowService.getStatistics();
  }

  @Get('reports/orders/:id')
  @ApiOperation({ summary: 'Xem chi tiet bao cao don hang theo ID' })
  getOrderReportDetail(@Param('id', ParseIntPipe) id: number) {
    return this.workflowService.getOrderReportDetail(id);
  }

  @Get('reports/products/:id')
  @ApiOperation({ summary: 'Xem chi tiet bao cao san pham theo ID' })
  getProductReportDetail(@Param('id', ParseIntPipe) id: number) {
    return this.workflowService.getProductReportDetail(id);
  }

  @Get('traces')
  @ApiOperation({ summary: 'Xem nhat ky cac API da goi giua cac microservice' })
  getTraces() {
    return this.workflowService.getTraces();
  }

  @Post('reset-demo')
  @ApiOperation({ summary: 'Reset toan bo du lieu mau cua 3 dich vu de demo lai' })
  resetDemo() {
    return this.workflowService.resetDemo();
  }
}

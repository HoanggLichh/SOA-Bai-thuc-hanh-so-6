import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateOrderReportDto,
  CreateProductReportDto,
  ReportItemInput,
} from './dto/report.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports (Dich vu Bao cao & Thong ke Ban hang)')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post('orders')
  @ApiOperation({ summary: 'Tao bao cao cho don hang (POST /reports/orders)' })
  createOrderReport(
    @Body() payload: CreateOrderReportDto | ReportItemInput[],
  ) {
    return this.reportsService.createOrderReport(payload);
  }

  @Post('products')
  @ApiOperation({
    summary: 'Tao/cap nhat bao cao cho san pham (POST /reports/products)',
  })
  createProductReports(
    @Body() payload: CreateProductReportDto | ReportItemInput[],
  ) {
    return this.reportsService.createProductReports(payload);
  }

  @Get('orders')
  @ApiOperation({
    summary: 'Thong ke danh sach bao cao don hang (GET /reports/orders)',
  })
  getOrderReports() {
    return this.reportsService.getOrderReports();
  }

  @Get('orders/:id')
  @ApiOperation({
    summary: 'Xem chi tiet bao cao don hang theo ID (GET /reports/orders/:id)',
  })
  getOrderReportById(@Param('id', ParseIntPipe) id: number) {
    return this.reportsService.getOrderReportById(id);
  }

  @Get('products')
  @ApiOperation({
    summary: 'Thong ke danh sach bao cao san pham (GET /reports/products)',
  })
  getProductReports() {
    return this.reportsService.getProductReports();
  }

  @Get('products/:id')
  @ApiOperation({
    summary:
      'Xem chi tiet bao cao san pham theo ID hoac product_id (GET /reports/products/:id)',
  })
  getProductReportById(@Param('id', ParseIntPipe) id: number) {
    return this.reportsService.getProductReportById(id);
  }

  @Post('reset')
  @ApiOperation({ summary: 'Xoa toan bo du lieu bao cao de reset test' })
  reset() {
    return this.reportsService.resetAll();
  }
}

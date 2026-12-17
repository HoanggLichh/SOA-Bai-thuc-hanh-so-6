import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  CreateOrderItemInput,
  CreateOrderItemsBatchDto,
} from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Order Items (Chi tiet San pham trong Don hang)')
@Controller('order_items')
export class OrderItemsController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Lay danh sach san pham trong cac don hang' })
  @ApiQuery({ name: 'order_id', required: false, description: 'Loc theo ID don hang' })
  findAll(@Query('order_id') orderId?: string) {
    return this.ordersService.findOrderItems(
      orderId ? Number(orderId) : undefined,
    );
  }

  @Post()
  @ApiOperation({
    summary: 'Them cac san pham vao don hang (POST /order_items)',
  })
  create(@Body() payload: CreateOrderItemsBatchDto | CreateOrderItemInput[]) {
    return this.ordersService.addOrderItems(payload);
  }
}

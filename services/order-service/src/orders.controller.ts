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
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders (Dich vu Quan ly Don hang)')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Lay danh sach tat ca don hang (kem order_items)' })
  findAll() {
    return this.ordersService.findAllOrders();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lay chi tiet don hang theo ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.ordersService.findOrderById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tao don hang moi (POST /orders)' })
  create(@Body() dto: CreateOrderDto) {
    return this.ordersService.createOrder(dto);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cap nhat trang thai don hang khi thanh toan & van chuyen (PUT /orders/:id)',
  })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateOrderStatus(id, dto);
  }

  @Post('reset')
  @ApiOperation({ summary: 'Xoa toan bo don hang de reset du lieu test' })
  reset() {
    return this.ordersService.resetAll();
  }
}

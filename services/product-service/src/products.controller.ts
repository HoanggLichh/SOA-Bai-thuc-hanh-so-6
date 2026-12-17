import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto';
import { ProductsService } from './products.service';

@ApiTags('Products (Dich vu Quan ly San pham)')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'Lay danh sach tat ca san pham' })
  @ApiQuery({ name: 'search', required: false, description: 'Tim kiem theo ten hoac SKU' })
  @ApiQuery({ name: 'category', required: false, description: 'Loc theo danh muc' })
  findAll(
    @Query('search') search?: string,
    @Query('category') category?: string,
  ) {
    return this.productsService.findAll(search, category);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lay thong tin chi tiet mot san pham theo ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Them moi san pham' })
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cap nhat thong tin hoac so luong ton kho san pham (PUT /products/:id)',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xoa san pham theo ID' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.remove(id);
  }

  @Post('reset')
  @ApiOperation({ summary: 'Khoi phuc du lieu mau ban dau cho san pham' })
  reset() {
    return {
      message: 'Da khoi phuc danh sach san pham mau',
      products: this.productsService.resetSeed(),
    };
  }
}

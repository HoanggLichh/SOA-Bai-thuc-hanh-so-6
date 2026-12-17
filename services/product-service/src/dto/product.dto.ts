import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  description: string;
  price: number;      // Gia ban (VND)
  cost: number;       // Gia goc (VND)
  quantity: number;   // So luong ton kho
  updated_at: string;
}

export class CreateProductDto {
  @ApiProperty({ example: 'SP007', description: 'Ma SKU san pham' })
  sku?: string;

  @ApiProperty({ example: 'Webcam Logitech C920 Full HD', description: 'Ten san pham' })
  name: string;

  @ApiPropertyOptional({ example: 'Phu kien', description: 'Danh muc san pham' })
  category?: string;

  @ApiPropertyOptional({ example: 'Webcam 1080p sac net cho hop truc tuyen' })
  description?: string;

  @ApiProperty({ example: 1850000, description: 'Gia ban tai thoi diem hien tai (VND)' })
  price: number;

  @ApiProperty({ example: 1300000, description: 'Gia goc cua san pham (VND)' })
  cost: number;

  @ApiProperty({ example: 25, description: 'So luong ton kho ban dau' })
  quantity: number;
}

export class UpdateProductDto {
  @ApiPropertyOptional({ example: 'Laptop Dell XPS 13' })
  name?: string;

  @ApiPropertyOptional({ example: 'Laptop' })
  category?: string;

  @ApiPropertyOptional({ example: 'Mo ta san pham' })
  description?: string;

  @ApiPropertyOptional({ example: 25900000, description: 'Gia ban moi (VND)' })
  price?: number;

  @ApiPropertyOptional({ example: 21000000, description: 'Gia goc moi (VND)' })
  cost?: number;

  @ApiPropertyOptional({ example: 18, description: 'So luong ton kho moi (ghi de truc tiep)' })
  quantity?: number;

  @ApiPropertyOptional({ example: 18, description: 'Alias cho quantity (so luong ton kho moi)' })
  stock?: number;

  @ApiPropertyOptional({
    example: -2,
    description: 'Thay doi so luong tuong doi (vd: -2 de tru 2 san pham khi dat hang)',
  })
  quantity_change?: number;
}

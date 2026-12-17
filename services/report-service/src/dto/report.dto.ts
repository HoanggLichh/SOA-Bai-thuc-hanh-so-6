import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReportItemInput {
  @ApiProperty({ example: 1, description: 'ID san pham khach hang da dat' })
  product_id: number;

  @ApiPropertyOptional({ example: 'Laptop Dell XPS 13 Plus' })
  product_name?: string;

  @ApiProperty({ example: 2, description: 'So luong san pham da ban' })
  total_sold: number;

  @ApiProperty({
    example: 57000000,
    description: 'Doanh thu dong san pham (unit_price * total_sold)',
  })
  revenue: number;

  @ApiProperty({
    example: 46000000,
    description: 'Tong gia von dong san pham (unit_cost * total_sold)',
  })
  cost: number;

  @ApiPropertyOptional({ example: 28500000, description: 'Don gia ban (tuy chon)' })
  unit_price?: number;

  @ApiPropertyOptional({ example: 23000000, description: 'Don gia goc (tuy chon)' })
  unit_cost?: number;
}

export class CreateOrderReportDto {
  @ApiPropertyOptional({ example: 1, description: 'ID don hang tu Order Service' })
  order_id?: number;

  @ApiPropertyOptional({ example: 'Nguyen Van A' })
  customer_name?: string;

  @ApiPropertyOptional({ example: 'nguyenvana@gmail.com' })
  customer_email?: string;

  @ApiPropertyOptional({ example: 'completed' })
  status?: string;

  @ApiPropertyOptional({
    type: [ReportItemInput],
    description: 'Danh sach san pham trong don hang can bao cao',
  })
  items?: ReportItemInput[];

  // Cho phep goi don gian truc tiep theo mau { product_id, total_sold, revenue, cost }
  @ApiPropertyOptional({ example: 1 })
  product_id?: number;

  @ApiPropertyOptional({ example: 'Laptop Dell XPS 13 Plus' })
  product_name?: string;

  @ApiPropertyOptional({ example: 2 })
  total_sold?: number;

  @ApiPropertyOptional({ example: 57000000 })
  revenue?: number;

  @ApiPropertyOptional({ example: 46000000 })
  cost?: number;
}

export class CreateProductReportDto {
  @ApiPropertyOptional({ example: 1, description: 'ID don hang lien quan (tuy chon)' })
  order_id?: number;

  @ApiPropertyOptional({
    type: [ReportItemInput],
    description: 'Danh sach { product_id, total_sold, revenue, cost }',
  })
  items?: ReportItemInput[];

  @ApiPropertyOptional({ example: 1 })
  product_id?: number;

  @ApiPropertyOptional({ example: 'Laptop Dell XPS 13 Plus' })
  product_name?: string;

  @ApiPropertyOptional({ example: 2 })
  total_sold?: number;

  @ApiPropertyOptional({ example: 57000000 })
  revenue?: number;

  @ApiPropertyOptional({ example: 46000000 })
  cost?: number;
}

export interface OrderReportItem {
  product_id: number;
  product_name: string;
  total_sold: number;
  unit_price: number;
  unit_cost: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface OrderReport {
  id: number;
  order_id: number | null;
  customer_name: string;
  customer_email: string;
  status: string;
  total_sold: number;
  revenue: number;
  cost: number;
  profit: number;
  profit_margin: number;
  items: OrderReportItem[];
  created_at: string;
}

export interface ProductReportHistoryEntry {
  order_id: number | null;
  total_sold: number;
  revenue: number;
  cost: number;
  profit: number;
  recorded_at: string;
}

export interface ProductReport {
  id: number;
  product_id: number;
  product_name: string;
  total_sold: number;
  revenue: number;
  cost: number;
  profit: number;
  profit_margin: number;
  order_count: number;
  last_sold_at: string;
  history: ProductReportHistoryEntry[];
}

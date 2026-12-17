import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'shipping'
  | 'completed'
  | 'cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name?: string;
  quantity: number;
  unit_price: number;
  unit_cost?: number;
  subtotal: number;
  created_at: string;
}

export interface Order {
  id: number;
  customer_name: string;
  customer_email: string;
  status: OrderStatus;
  total_amount: number;
  total_quantity: number;
  reported: boolean;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
}

export class CreateOrderItemInput {
  @ApiPropertyOptional({ example: 1, description: 'ID don hang (neu gui don le)' })
  order_id?: number;

  @ApiProperty({ example: 1, description: 'ID san pham khach hang da chon' })
  product_id: number;

  @ApiPropertyOptional({ example: 'Laptop Dell XPS 13 Plus' })
  product_name?: string;

  @ApiProperty({ example: 2, description: 'So luong san pham muon dat' })
  quantity: number;

  @ApiProperty({ example: 28500000, description: 'Gia san pham tai thoi diem dat hang' })
  unit_price: number;

  @ApiPropertyOptional({ example: 23000000, description: 'Gia goc san pham (tuy chon)' })
  unit_cost?: number;
}

export class CreateOrderDto {
  @ApiProperty({ example: 'Nguyen Van A', description: 'Ten khach hang' })
  customer_name: string;

  @ApiProperty({ example: 'nguyenvana@gmail.com', description: 'Email cua khach hang' })
  customer_email: string;

  @ApiPropertyOptional({ example: 'pending', description: 'Trang thai don hang ban dau' })
  status?: OrderStatus;

  @ApiPropertyOptional({
    type: [CreateOrderItemInput],
    description: 'Tuy chon: co the gui kem items hoac goi rieng POST /order_items',
  })
  items?: CreateOrderItemInput[];
}

export class CreateOrderItemsBatchDto {
  @ApiProperty({ example: 1, description: 'ID don hang' })
  order_id: number;

  @ApiPropertyOptional({ example: 1, description: 'ID san pham (khi them 1 san pham)' })
  product_id?: number;

  @ApiPropertyOptional({ example: 'Laptop Dell XPS 13 Plus' })
  product_name?: string;

  @ApiPropertyOptional({ example: 2, description: 'So luong dat mua' })
  quantity?: number;

  @ApiPropertyOptional({ example: 28500000, description: 'Gia san pham tai thoi diem dat hang' })
  unit_price?: number;

  @ApiPropertyOptional({ example: 23000000 })
  unit_cost?: number;

  @ApiPropertyOptional({
    type: [CreateOrderItemInput],
    description: 'Danh sach san pham neu them nhieu san pham cung luc',
  })
  items?: CreateOrderItemInput[];
}

export class UpdateOrderStatusDto {
  @ApiProperty({
    example: 'completed',
    enum: ['pending', 'paid', 'shipping', 'completed', 'cancelled'],
    description: 'Trang thai don hang (vi du: "completed")',
  })
  status: OrderStatus;

  @ApiPropertyOptional({ example: true, description: 'Danh dau da tao bao cao hay chua' })
  reported?: boolean;
}

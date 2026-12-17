import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CheckoutItemDto {
  @ApiProperty({ example: 1, description: 'ID san pham' })
  product_id: number;

  @ApiProperty({ example: 2, description: 'So luong dat mua' })
  quantity: number;

  @ApiPropertyOptional({
    example: 28500000,
    description: 'Gia san pham tai thoi diem dat (tuy chon, mac dinh lay tu Product Service)',
  })
  unit_price?: number;
}

export class CheckoutWorkflowDto {
  @ApiProperty({ example: 'Nguyen Van A', description: 'Ten khach hang' })
  customer_name: string;

  @ApiProperty({ example: 'nguyenvana@gmail.com', description: 'Email khach hang' })
  customer_email: string;

  @ApiProperty({
    type: [CheckoutItemDto],
    description: 'Danh sach san pham dat mua',
  })
  items: CheckoutItemDto[];

  @ApiPropertyOptional({
    example: false,
    description: 'Neu true, tu dong xac nhan thanh toan (completed) va tao bao cao ngay sau khi dat hang',
  })
  auto_complete?: boolean;
}

export interface ApiTraceEntry {
  id: number;
  timestamp: string;
  step: string;
  method: string;
  url: string;
  status: number;
  duration_ms: number;
  request_body?: unknown;
  response_body?: unknown;
}

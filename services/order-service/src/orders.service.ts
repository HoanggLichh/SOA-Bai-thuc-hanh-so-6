import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  CreateOrderDto,
  CreateOrderItemInput,
  CreateOrderItemsBatchDto,
  Order,
  OrderItem,
  OrderStatus,
  UpdateOrderStatusDto,
} from './dto/order.dto';

const VALID_STATUSES: OrderStatus[] = [
  'pending',
  'paid',
  'shipping',
  'completed',
  'cancelled',
];

@Injectable()
export class OrdersService {
  private readonly ordersFile: string;
  private readonly itemsFile: string;
  private orders: Order[] = [];
  private orderItems: OrderItem[] = [];

  constructor() {
    const dataDir = path.resolve(
      process.cwd(),
      'services',
      'order-service',
      'data',
    );
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.ordersFile = path.join(dataDir, 'orders.json');
    this.itemsFile = path.join(dataDir, 'order_items.json');
    this.loadData();
  }

  private loadData() {
    try {
      this.orders = fs.existsSync(this.ordersFile)
        ? JSON.parse(fs.readFileSync(this.ordersFile, 'utf-8'))
        : [];
    } catch {
      this.orders = [];
    }
    try {
      this.orderItems = fs.existsSync(this.itemsFile)
        ? JSON.parse(fs.readFileSync(this.itemsFile, 'utf-8'))
        : [];
    } catch {
      this.orderItems = [];
    }
  }

  private saveData() {
    fs.writeFileSync(
      this.ordersFile,
      JSON.stringify(this.orders, null, 2),
      'utf-8',
    );
    fs.writeFileSync(
      this.itemsFile,
      JSON.stringify(this.orderItems, null, 2),
      'utf-8',
    );
  }

  private attachItems(order: Order): Order {
    const items = this.orderItems.filter((i) => i.order_id === order.id);
    return { ...order, items };
  }

  private recalculateOrderTotals(orderId: number) {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) return;
    const items = this.orderItems.filter((i) => i.order_id === orderId);
    order.total_amount = items.reduce((sum, i) => sum + i.subtotal, 0);
    order.total_quantity = items.reduce((sum, i) => sum + i.quantity, 0);
    order.updated_at = new Date().toISOString();
  }

  findAllOrders(): Order[] {
    return this.orders
      .map((o) => this.attachItems(o))
      .sort((a, b) => b.id - a.id);
  }

  findOrderById(id: number): Order {
    const order = this.orders.find((o) => o.id === id);
    if (!order) {
      throw new NotFoundException(`Khong tim thay don hang voi id=${id}`);
    }
    return this.attachItems(order);
  }

  createOrder(dto: CreateOrderDto): Order {
    if (!dto.customer_name || !dto.customer_email) {
      throw new BadRequestException(
        'Vui long cung cap customer_name va customer_email',
      );
    }
    const status: OrderStatus = dto.status || 'pending';
    if (!VALID_STATUSES.includes(status)) {
      throw new BadRequestException(
        `Trang thai khong hop le. Cho phep: ${VALID_STATUSES.join(', ')}`,
      );
    }

    const nextId =
      this.orders.length > 0
        ? Math.max(...this.orders.map((o) => o.id)) + 1
        : 1;
    const now = new Date().toISOString();

    const newOrder: Order = {
      id: nextId,
      customer_name: dto.customer_name.trim(),
      customer_email: dto.customer_email.trim(),
      status,
      total_amount: 0,
      total_quantity: 0,
      reported: false,
      created_at: now,
      updated_at: now,
    };

    this.orders.push(newOrder);

    if (Array.isArray(dto.items) && dto.items.length > 0) {
      this.addOrderItems({ order_id: nextId, items: dto.items });
    } else {
      this.saveData();
    }

    return this.findOrderById(nextId);
  }

  updateOrderStatus(id: number, dto: UpdateOrderStatusDto): Order {
    const order = this.orders.find((o) => o.id === id);
    if (!order) {
      throw new NotFoundException(`Khong tim thay don hang voi id=${id}`);
    }
    if (dto.status != null) {
      if (!VALID_STATUSES.includes(dto.status)) {
        throw new BadRequestException(
          `Trang thai "${dto.status}" khong hop le. Cho phep: ${VALID_STATUSES.join(', ')}`,
        );
      }
      order.status = dto.status;
    }
    if (dto.reported != null) {
      order.reported = Boolean(dto.reported);
    }
    order.updated_at = new Date().toISOString();
    this.saveData();
    return this.attachItems(order);
  }

  findOrderItems(orderId?: number): OrderItem[] {
    if (orderId != null && !Number.isNaN(orderId)) {
      return this.orderItems.filter((i) => i.order_id === orderId);
    }
    return [...this.orderItems];
  }

  addOrderItems(
    payload: CreateOrderItemsBatchDto | CreateOrderItemInput[],
  ): { added: OrderItem[]; order: Order } {
    let normalizedItems: Array<CreateOrderItemInput & { order_id: number }> = [];

    if (Array.isArray(payload)) {
      normalizedItems = payload.map((item) => ({
        ...item,
        order_id: Number(item.order_id),
      }));
    } else if (Array.isArray(payload.items) && payload.items.length > 0) {
      normalizedItems = payload.items.map((item) => ({
        ...item,
        order_id: Number(item.order_id ?? payload.order_id),
      }));
    } else if (payload.product_id != null) {
      normalizedItems = [
        {
          order_id: Number(payload.order_id),
          product_id: Number(payload.product_id),
          product_name: payload.product_name,
          quantity: Number(payload.quantity),
          unit_price: Number(payload.unit_price),
          unit_cost: payload.unit_cost != null ? Number(payload.unit_cost) : undefined,
        },
      ];
    }

    if (normalizedItems.length === 0) {
      throw new BadRequestException(
        'Vui long cung cap it nhat 1 san pham (order_id, product_id, quantity, unit_price)',
      );
    }

    const touchedOrderIds = new Set<number>();
    const added: OrderItem[] = [];
    const now = new Date().toISOString();

    for (const item of normalizedItems) {
      if (!item.order_id || Number.isNaN(item.order_id)) {
        throw new BadRequestException('Thieu order_id hop le cho order_item');
      }
      const orderExists = this.orders.some((o) => o.id === item.order_id);
      if (!orderExists) {
        throw new NotFoundException(
          `Khong tim thay don hang voi order_id=${item.order_id}`,
        );
      }
      const qty = Number(item.quantity);
      const unitPrice = Number(item.unit_price);
      if (!item.product_id || qty <= 0 || unitPrice < 0) {
        throw new BadRequestException(
          'Moi order_item phai co product_id, quantity > 0 va unit_price >= 0',
        );
      }

      const nextItemId =
        this.orderItems.length > 0
          ? Math.max(...this.orderItems.map((i) => i.id)) + 1
          : 1;

      const createdItem: OrderItem = {
        id: nextItemId,
        order_id: item.order_id,
        product_id: Number(item.product_id),
        product_name: item.product_name || `San pham #${item.product_id}`,
        quantity: qty,
        unit_price: unitPrice,
        unit_cost: item.unit_cost != null ? Number(item.unit_cost) : undefined,
        subtotal: qty * unitPrice,
        created_at: now,
      };
      this.orderItems.push(createdItem);
      added.push(createdItem);
      touchedOrderIds.add(item.order_id);
    }

    for (const oid of touchedOrderIds) {
      this.recalculateOrderTotals(oid);
    }
    this.saveData();

    const primaryOrderId = normalizedItems[0].order_id;
    return {
      added,
      order: this.findOrderById(primaryOrderId),
    };
  }

  resetAll() {
    this.orders = [];
    this.orderItems = [];
    this.saveData();
    return { message: 'Da xoa toan bo du lieu don hang va order_items' };
  }
}

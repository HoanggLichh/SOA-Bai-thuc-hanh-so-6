import {
  BadGatewayException,
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ApiTraceEntry, CheckoutWorkflowDto } from './dto/workflow.dto';

@Injectable()
export class WorkflowService {
  private readonly productUrl =
    process.env.PRODUCT_SERVICE_URL || 'http://localhost:3001';
  private readonly orderUrl =
    process.env.ORDER_SERVICE_URL || 'http://localhost:3002';
  private readonly reportUrl =
    process.env.REPORT_SERVICE_URL || 'http://localhost:3003';

  private traces: ApiTraceEntry[] = [];
  private traceSeq = 1;

  getConfig() {
    return {
      product_service: this.productUrl,
      order_service: this.orderUrl,
      report_service: this.reportUrl,
    };
  }

  getTraces(): ApiTraceEntry[] {
    return [...this.traces].reverse();
  }

  clearTraces() {
    this.traces = [];
    this.traceSeq = 1;
    return { cleared: true };
  }

  private async callService<T = any>(
    step: string,
    method: string,
    url: string,
    body?: unknown,
  ): Promise<{ data: T; trace: ApiTraceEntry }> {
    const started = Date.now();
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers:
          body !== undefined
            ? { 'Content-Type': 'application/json' }
            : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err: any) {
      const trace: ApiTraceEntry = {
        id: this.traceSeq++,
        timestamp: new Date().toISOString(),
        step,
        method,
        url,
        status: 503,
        duration_ms: Date.now() - started,
        request_body: body,
        response_body: { error: err?.message || 'Service unavailable' },
      };
      this.pushTrace(trace);
      throw new BadGatewayException(
        `Khong the ket noi toi dich vu ${url}: ${err?.message || 'Connection failed'}`,
      );
    }

    const text = await response.text();
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }

    const trace: ApiTraceEntry = {
      id: this.traceSeq++,
      timestamp: new Date().toISOString(),
      step,
      method,
      url,
      status: response.status,
      duration_ms: Date.now() - started,
      request_body: body,
      response_body: parsed,
    };
    this.pushTrace(trace);

    if (!response.ok) {
      const msg =
        (parsed && (parsed.message || parsed.error)) ||
        `Loi tu ${url} (HTTP ${response.status})`;
      throw new BadRequestException(
        Array.isArray(msg) ? msg.join('; ') : String(msg),
      );
    }

    return { data: parsed as T, trace };
  }

  private pushTrace(trace: ApiTraceEntry) {
    this.traces.push(trace);
    if (this.traces.length > 100) {
      this.traces.shift();
    }
  }

  async checkHealth() {
    const check = async (name: string, url: string) => {
      try {
        const res = await fetch(url);
        return { name, url, ok: res.ok, status: res.status };
      } catch {
        return { name, url, ok: false, status: 0 };
      }
    };

    const [product, order, report] = await Promise.all([
      check('Product Service', `${this.productUrl}/products`),
      check('Order Service', `${this.orderUrl}/orders`),
      check('Report Service', `${this.reportUrl}/reports/orders`),
    ]);

    return {
      gateway: { ok: true, port: Number(process.env.GATEWAY_PORT || 3000) },
      services: { product, order, report },
      swagger: {
        gateway: `http://localhost:${process.env.GATEWAY_PORT || 3000}/api`,
        product: `${this.productUrl}/api`,
        order: `${this.orderUrl}/api`,
        report: `${this.reportUrl}/api`,
      },
    };
  }

  async getProducts() {
    const { data } = await this.callService(
      'Buoc 1: Lay danh sach san pham',
      'GET',
      `${this.productUrl}/products`,
    );
    return data;
  }

  async getOrders() {
    const { data } = await this.callService(
      'Lay danh sach don hang',
      'GET',
      `${this.orderUrl}/orders`,
    );
    return data;
  }

  async checkout(dto: CheckoutWorkflowDto) {
    if (!dto.customer_name || !dto.customer_email) {
      throw new BadRequestException(
        'Vui long nhap ten va email khach hang (customer_name, customer_email)',
      );
    }
    if (!Array.isArray(dto.items) || dto.items.length === 0) {
      throw new BadRequestException('Gio hang phai co it nhat 1 san pham');
    }

    const stepTraces: ApiTraceEntry[] = [];

    // 1. Lay danh sach san pham tu Product Service de kiem tra ton kho & gia
    const productsRes = await this.callService<any[]>(
      'Buoc 1: Kiem tra san pham & ton kho',
      'GET',
      `${this.productUrl}/products`,
    );
    stepTraces.push(productsRes.trace);

    const productMap = new Map<number, any>();
    for (const p of productsRes.data) {
      productMap.set(Number(p.id), p);
    }

    // Gom cac san pham trung product_id neu co va kiem tra ton kho
    const mergedQuantities = new Map<number, { quantity: number; customPrice?: number }>();
    for (const item of dto.items) {
      const pid = Number(item.product_id);
      const qty = Number(item.quantity);
      if (!pid || qty <= 0) {
        throw new BadRequestException('San pham va so luong dat mua khong hop le');
      }
      const prev = mergedQuantities.get(pid);
      mergedQuantities.set(pid, {
        quantity: (prev?.quantity || 0) + qty,
        customPrice: item.unit_price ?? prev?.customPrice,
      });
    }

    const validatedItems: Array<{
      product: any;
      product_id: number;
      product_name: string;
      quantity: number;
      unit_price: number;
      unit_cost: number;
    }> = [];

    for (const [pid, info] of mergedQuantities.entries()) {
      const product = productMap.get(pid);
      if (!product) {
        throw new BadRequestException(`San pham ID=${pid} khong ton tai`);
      }
      if (product.quantity < info.quantity) {
        throw new BadRequestException(
          `San pham "${product.name}" chi con ${product.quantity} trong kho (yeu cau ${info.quantity})`,
        );
      }
      validatedItems.push({
        product,
        product_id: pid,
        product_name: product.name,
        quantity: info.quantity,
        unit_price: info.customPrice != null ? Number(info.customPrice) : Number(product.price),
        unit_cost: Number(product.cost ?? Math.round(Number(product.price) * 0.75)),
      });
    }

    // 2. Tao don hang qua Order Service (POST /orders)
    const orderRes = await this.callService<any>(
      'Buoc 2a: Tao don hang (POST /orders)',
      'POST',
      `${this.orderUrl}/orders`,
      {
        customer_name: dto.customer_name,
        customer_email: dto.customer_email,
        status: 'pending',
      },
    );
    stepTraces.push(orderRes.trace);
    const createdOrder = orderRes.data;

    // 3. Them san pham vao don hang (POST /order_items)
    const orderItemsPayload = {
      order_id: createdOrder.id,
      items: validatedItems.map((i) => ({
        product_id: i.product_id,
        product_name: i.product_name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        unit_cost: i.unit_cost,
      })),
    };
    const itemsRes = await this.callService<any>(
      'Buoc 2b: Them san pham vao don hang (POST /order_items)',
      'POST',
      `${this.orderUrl}/order_items`,
      orderItemsPayload,
    );
    stepTraces.push(itemsRes.trace);

    // 4. Cap nhat lai so luong ton kho san pham (PUT /products/:id)
    const updatedProducts: any[] = [];
    for (const item of validatedItems) {
      const remainingQty = item.product.quantity - item.quantity;
      const updateRes = await this.callService<any>(
        `Buoc 2c: Cap nhat ton kho SP #${item.product_id} (PUT /products/${item.product_id})`,
        'PUT',
        `${this.productUrl}/products/${item.product_id}`,
        { quantity: remainingQty },
      );
      stepTraces.push(updateRes.trace);
      updatedProducts.push(updateRes.data);
    }

    let completionResult: any = null;
    if (dto.auto_complete) {
      completionResult = await this.completeOrderAndReport(createdOrder.id);
      stepTraces.push(...completionResult.traces);
    }

    return {
      message: dto.auto_complete
        ? 'Da hoan tat dat hang, thanh toan/van chuyen va tao bao cao thanh cong'
        : 'Da tao don hang va cap nhat ton kho thanh cong',
      order: completionResult ? completionResult.order : itemsRes.data.order,
      updated_products: updatedProducts,
      reports: completionResult ? completionResult.reports : null,
      traces: stepTraces,
    };
  }

  async completeOrderAndReport(orderId: number) {
    const stepTraces: ApiTraceEntry[] = [];

    // Lay thong tin don hang hien tai
    const orderDetailRes = await this.callService<any>(
      `Lay chi tiet don hang #${orderId}`,
      'GET',
      `${this.orderUrl}/orders/${orderId}`,
    );
    stepTraces.push(orderDetailRes.trace);
    const order = orderDetailRes.data;

    if (!order.items || order.items.length === 0) {
      throw new BadRequestException(
        `Don hang #${orderId} chua co san pham nao (order_items rong)`,
      );
    }

    // Lay thong tin san pham de dam bao co gia goc (cost) chinh xac
    const productsRes = await this.callService<any[]>(
      'Lay gia goc san pham de tinh bao cao',
      'GET',
      `${this.productUrl}/products`,
    );
    stepTraces.push(productsRes.trace);
    const productMap = new Map<number, any>(
      productsRes.data.map((p) => [Number(p.id), p]),
    );

    // 3. Cap nhat trang thai don hang -> "completed" (PUT /orders/:id)
    const updateStatusRes = await this.callService<any>(
      `Buoc 3: Cap nhat trang thai don hang #${orderId} -> completed (PUT /orders/${orderId})`,
      'PUT',
      `${this.orderUrl}/orders/${orderId}`,
      { status: 'completed', reported: true },
    );
    stepTraces.push(updateStatusRes.trace);

    // Chuan bi du lieu nghiep vu cho Report Service
    const reportItems = order.items.map((item: any) => {
      const prod = productMap.get(Number(item.product_id));
      const unitPrice = Number(item.unit_price);
      const unitCost =
        item.unit_cost != null
          ? Number(item.unit_cost)
          : prod
            ? Number(prod.cost)
            : Math.round(unitPrice * 0.75);
      const qty = Number(item.quantity);
      return {
        product_id: Number(item.product_id),
        product_name: item.product_name || prod?.name || `San pham #${item.product_id}`,
        total_sold: qty,
        unit_price: unitPrice,
        unit_cost: unitCost,
        revenue: unitPrice * qty,
        cost: unitCost * qty,
      };
    });

    // 4a. Tao bao cao don hang (POST /reports/orders)
    const orderReportRes = await this.callService<any>(
      'Buoc 4a: Tao bao cao don hang (POST /reports/orders)',
      'POST',
      `${this.reportUrl}/reports/orders`,
      {
        order_id: order.id,
        customer_name: order.customer_name,
        customer_email: order.customer_email,
        status: 'completed',
        items: reportItems,
      },
    );
    stepTraces.push(orderReportRes.trace);

    // 4b. Tao bao cao san pham (POST /reports/products)
    const productReportRes = await this.callService<any>(
      'Buoc 4b: Tao bao cao san pham (POST /reports/products)',
      'POST',
      `${this.reportUrl}/reports/products`,
      {
        order_id: order.id,
        items: reportItems,
      },
    );
    stepTraces.push(productReportRes.trace);

    return {
      message: `Da hoan tat thanh toan/van chuyen cho don hang #${orderId} va ghi nhan bao cao`,
      order: updateStatusRes.data,
      reports: {
        order_report: orderReportRes.data,
        product_reports: productReportRes.data,
      },
      traces: stepTraces,
    };
  }

  async getStatistics() {
    const [orderReportsRes, productReportsRes] = await Promise.all([
      this.callService<any>(
        'Thong ke: Lay bao cao don hang (GET /reports/orders)',
        'GET',
        `${this.reportUrl}/reports/orders`,
      ),
      this.callService<any>(
        'Thong ke: Lay bao cao san pham (GET /reports/products)',
        'GET',
        `${this.reportUrl}/reports/products`,
      ),
    ]);

    return {
      order_reports: orderReportsRes.data,
      product_reports: productReportsRes.data,
    };
  }

  async getOrderReportDetail(id: number) {
    const { data } = await this.callService<any>(
      `Thong ke: Xem chi tiet bao cao don hang #${id} (GET /reports/orders/${id})`,
      'GET',
      `${this.reportUrl}/reports/orders/${id}`,
    );
    return data;
  }

  async getProductReportDetail(id: number) {
    const { data } = await this.callService<any>(
      `Thong ke: Xem chi tiet bao cao san pham #${id} (GET /reports/products/${id})`,
      'GET',
      `${this.reportUrl}/reports/products/${id}`,
    );
    return data;
  }

  async resetDemo() {
    await Promise.all([
      this.callService('Reset Product Service', 'POST', `${this.productUrl}/products/reset`),
      this.callService('Reset Order Service', 'POST', `${this.orderUrl}/orders/reset`),
      this.callService('Reset Report Service', 'POST', `${this.reportUrl}/reports/reset`),
    ]);
    this.clearTraces();
    return { message: 'Da khoi phuc du lieu mau cho ca 3 dich vu' };
  }
}

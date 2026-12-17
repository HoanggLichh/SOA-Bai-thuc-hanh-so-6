import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  CreateOrderReportDto,
  CreateProductReportDto,
  OrderReport,
  OrderReportItem,
  ProductReport,
  ReportItemInput,
} from './dto/report.dto';

@Injectable()
export class ReportsService {
  private readonly orderReportsFile: string;
  private readonly productReportsFile: string;
  private orderReports: OrderReport[] = [];
  private productReports: ProductReport[] = [];

  constructor() {
    const dataDir = path.resolve(
      process.cwd(),
      'services',
      'report-service',
      'data',
    );
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.orderReportsFile = path.join(dataDir, 'order-reports.json');
    this.productReportsFile = path.join(dataDir, 'product-reports.json');
    this.loadData();
  }

  private loadData() {
    try {
      this.orderReports = fs.existsSync(this.orderReportsFile)
        ? JSON.parse(fs.readFileSync(this.orderReportsFile, 'utf-8'))
        : [];
    } catch {
      this.orderReports = [];
    }
    try {
      this.productReports = fs.existsSync(this.productReportsFile)
        ? JSON.parse(fs.readFileSync(this.productReportsFile, 'utf-8'))
        : [];
    } catch {
      this.productReports = [];
    }
  }

  private saveData() {
    fs.writeFileSync(
      this.orderReportsFile,
      JSON.stringify(this.orderReports, null, 2),
      'utf-8',
    );
    fs.writeFileSync(
      this.productReportsFile,
      JSON.stringify(this.productReports, null, 2),
      'utf-8',
    );
  }

  private normalizeItems(
    payload: CreateOrderReportDto | CreateProductReportDto | ReportItemInput[],
  ): ReportItemInput[] {
    if (Array.isArray(payload)) {
      return payload;
    }
    if (Array.isArray(payload.items) && payload.items.length > 0) {
      return payload.items;
    }
    if (payload.product_id != null) {
      return [
        {
          product_id: Number(payload.product_id),
          product_name: payload.product_name,
          total_sold: Number(payload.total_sold),
          revenue: Number(payload.revenue),
          cost: Number(payload.cost),
        },
      ];
    }
    return [];
  }

  private calcMargin(revenue: number, profit: number): number {
    if (revenue <= 0) return 0;
    return Math.round((profit / revenue) * 10000) / 100;
  }

  createOrderReport(
    payload: CreateOrderReportDto | ReportItemInput[],
  ): OrderReport {
    const rawItems = this.normalizeItems(payload);
    if (rawItems.length === 0) {
      throw new BadRequestException(
        'Vui long cung cap danh sach san pham { product_id, total_sold, revenue, cost }',
      );
    }

    const items: OrderReportItem[] = rawItems.map((item) => {
      const totalSold = Number(item.total_sold);
      const revenue = Number(item.revenue);
      const cost = Number(item.cost);
      if (!item.product_id || totalSold <= 0 || Number.isNaN(revenue) || Number.isNaN(cost)) {
        throw new BadRequestException(
          'Du lieu bao cao khong hop le (yeu cau product_id, total_sold > 0, revenue, cost)',
        );
      }
      const profit = revenue - cost;
      return {
        product_id: Number(item.product_id),
        product_name: item.product_name || `San pham #${item.product_id}`,
        total_sold: totalSold,
        unit_price:
          item.unit_price != null
            ? Number(item.unit_price)
            : Math.round(revenue / totalSold),
        unit_cost:
          item.unit_cost != null
            ? Number(item.unit_cost)
            : Math.round(cost / totalSold),
        revenue,
        cost,
        profit,
      };
    });

    const totalSold = items.reduce((s, i) => s + i.total_sold, 0);
    const totalRevenue = items.reduce((s, i) => s + i.revenue, 0);
    const totalCost = items.reduce((s, i) => s + i.cost, 0);
    const totalProfit = totalRevenue - totalCost;

    const meta = Array.isArray(payload) ? {} : payload;
    const nextId =
      this.orderReports.length > 0
        ? Math.max(...this.orderReports.map((r) => r.id)) + 1
        : 1;

    const report: OrderReport = {
      id: nextId,
      order_id: meta.order_id != null ? Number(meta.order_id) : null,
      customer_name: meta.customer_name || 'Khach vang lai',
      customer_email: meta.customer_email || '',
      status: meta.status || 'completed',
      total_sold: totalSold,
      revenue: totalRevenue,
      cost: totalCost,
      profit: totalProfit,
      profit_margin: this.calcMargin(totalRevenue, totalProfit),
      items,
      created_at: new Date().toISOString(),
    };

    this.orderReports.push(report);
    this.saveData();
    return report;
  }

  createProductReports(
    payload: CreateProductReportDto | ReportItemInput[],
  ): { updated: ProductReport[] } {
    const rawItems = this.normalizeItems(payload);
    if (rawItems.length === 0) {
      throw new BadRequestException(
        'Vui long cung cap danh sach { product_id, total_sold, revenue, cost }',
      );
    }

    const orderId =
      !Array.isArray(payload) && payload.order_id != null
        ? Number(payload.order_id)
        : null;
    const now = new Date().toISOString();
    const updated: ProductReport[] = [];

    for (const item of rawItems) {
      const productId = Number(item.product_id);
      const totalSold = Number(item.total_sold);
      const revenue = Number(item.revenue);
      const cost = Number(item.cost);

      if (!productId || totalSold <= 0 || Number.isNaN(revenue) || Number.isNaN(cost)) {
        throw new BadRequestException(
          'Du lieu bao cao san pham khong hop le (yeu cau product_id, total_sold > 0, revenue, cost)',
        );
      }

      const profit = revenue - cost;
      let existing = this.productReports.find(
        (r) => r.product_id === productId,
      );

      if (existing) {
        existing.total_sold += totalSold;
        existing.revenue += revenue;
        existing.cost += cost;
        existing.profit = existing.revenue - existing.cost;
        existing.profit_margin = this.calcMargin(existing.revenue, existing.profit);
        existing.order_count += 1;
        existing.last_sold_at = now;
        if (item.product_name) {
          existing.product_name = item.product_name;
        }
        existing.history.push({
          order_id: orderId,
          total_sold: totalSold,
          revenue,
          cost,
          profit,
          recorded_at: now,
        });
        updated.push(existing);
      } else {
        const nextId =
          this.productReports.length > 0
            ? Math.max(...this.productReports.map((r) => r.id)) + 1
            : 1;
        const created: ProductReport = {
          id: nextId,
          product_id: productId,
          product_name: item.product_name || `San pham #${productId}`,
          total_sold: totalSold,
          revenue,
          cost,
          profit,
          profit_margin: this.calcMargin(revenue, profit),
          order_count: 1,
          last_sold_at: now,
          history: [
            {
              order_id: orderId,
              total_sold: totalSold,
              revenue,
              cost,
              profit,
              recorded_at: now,
            },
          ],
        };
        this.productReports.push(created);
        updated.push(created);
      }
    }

    this.saveData();
    return { updated };
  }

  getOrderReports() {
    const totalRevenue = this.orderReports.reduce((s, r) => s + r.revenue, 0);
    const totalCost = this.orderReports.reduce((s, r) => s + r.cost, 0);
    const totalProfit = totalRevenue - totalCost;
    const totalItemsSold = this.orderReports.reduce((s, r) => s + r.total_sold, 0);

    return {
      summary: {
        total_orders: this.orderReports.length,
        total_items_sold: totalItemsSold,
        total_revenue: totalRevenue,
        total_cost: totalCost,
        total_profit: totalProfit,
        profit_margin: this.calcMargin(totalRevenue, totalProfit),
      },
      data: [...this.orderReports].sort((a, b) => b.id - a.id),
    };
  }

  getOrderReportById(id: number): OrderReport {
    const report = this.orderReports.find(
      (r) => r.id === id || r.order_id === id,
    );
    if (!report) {
      throw new NotFoundException(
        `Khong tim thay bao cao don hang voi id/order_id=${id}`,
      );
    }
    return report;
  }

  getProductReports() {
    const totalSold = this.productReports.reduce((s, r) => s + r.total_sold, 0);
    const totalRevenue = this.productReports.reduce((s, r) => s + r.revenue, 0);
    const totalCost = this.productReports.reduce((s, r) => s + r.cost, 0);
    const totalProfit = totalRevenue - totalCost;
    const sorted = [...this.productReports].sort((a, b) => b.revenue - a.revenue);

    return {
      summary: {
        total_products_tracked: this.productReports.length,
        total_sold: totalSold,
        total_revenue: totalRevenue,
        total_cost: totalCost,
        total_profit: totalProfit,
        profit_margin: this.calcMargin(totalRevenue, totalProfit),
        top_selling_product: sorted.length > 0 ? sorted[0].product_name : null,
      },
      data: sorted,
    };
  }

  getProductReportById(id: number): ProductReport {
    const report = this.productReports.find(
      (r) => r.id === id || r.product_id === id,
    );
    if (!report) {
      throw new NotFoundException(
        `Khong tim thay bao cao san pham voi id/product_id=${id}`,
      );
    }
    return report;
  }

  resetAll() {
    this.orderReports = [];
    this.productReports = [];
    this.saveData();
    return { message: 'Da xoa toan bo du lieu bao cao don hang va san pham' };
  }
}

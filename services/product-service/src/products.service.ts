import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { CreateProductDto, Product, UpdateProductDto } from './dto/product.dto';

const INITIAL_PRODUCTS: Omit<Product, 'updated_at'>[] = [
  {
    id: 1,
    sku: 'LAP-XPS13',
    name: 'Laptop Dell XPS 13 Plus',
    category: 'Laptop',
    description: 'Intel Core i7, 16GB RAM, 512GB SSD, man hinh 13.4 inch OLED',
    price: 28500000,
    cost: 23000000,
    quantity: 15,
  },
  {
    id: 2,
    sku: 'KEY-K2PRO',
    name: 'Ban phim co Keychron K2 Pro',
    category: 'Phu kien',
    description: 'Khong day Bluetooth/USB-C, Hot-swap, Keycap PBT Double-shot',
    price: 2450000,
    cost: 1750000,
    quantity: 40,
  },
  {
    id: 3,
    sku: 'MOU-MX3S',
    name: 'Chuot Logitech MX Master 3S',
    category: 'Phu kien',
    description: 'Cam bien 8000 DPI, nut bam yen tinh, ket noi da thiet bi',
    price: 2390000,
    cost: 1700000,
    quantity: 35,
  },
  {
    id: 4,
    sku: 'AUD-XM5',
    name: 'Tai nghe Sony WH-1000XM5',
    category: 'Am thanh',
    description: 'Chong on chu dong ANC cao cap, pin 30 gio, sac nhanh',
    price: 7990000,
    cost: 6100000,
    quantity: 20,
  },
  {
    id: 5,
    sku: 'MON-U2723',
    name: 'Man hinh Dell UltraSharp 27" 4K',
    category: 'Man hinh',
    description: 'Tam nen IPS Black, 98% DCI-P3, cong USB-C Hub 90W',
    price: 13500000,
    cost: 10800000,
    quantity: 12,
  },
  {
    id: 6,
    sku: 'SSD-990PRO',
    name: 'O cung SSD Samsung 990 PRO 1TB',
    category: 'Linh kien',
    description: 'NVMe PCIe Gen 4.0 x4, toc do doc 7450 MB/s',
    price: 2890000,
    cost: 2150000,
    quantity: 50,
  },
];

@Injectable()
export class ProductsService {
  private readonly dataFile: string;
  private products: Product[] = [];

  constructor() {
    this.dataFile = path.resolve(
      process.cwd(),
      'services',
      'product-service',
      'data',
      'products.json',
    );
    this.loadData();
  }

  private loadData() {
    const dir = path.dirname(this.dataFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.dataFile)) {
      this.resetSeed();
      return;
    }
    try {
      const raw = fs.readFileSync(this.dataFile, 'utf-8');
      this.products = JSON.parse(raw);
    } catch {
      this.resetSeed();
    }
  }

  private saveData() {
    fs.writeFileSync(
      this.dataFile,
      JSON.stringify(this.products, null, 2),
      'utf-8',
    );
  }

  resetSeed(): Product[] {
    const now = new Date().toISOString();
    this.products = INITIAL_PRODUCTS.map((p) => ({ ...p, updated_at: now }));
    this.saveData();
    return this.products;
  }

  findAll(search?: string, category?: string): Product[] {
    let result = [...this.products];
    if (category && category !== 'all') {
      const cat = category.toLowerCase();
      result = result.filter((p) => p.category.toLowerCase() === cat);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q),
      );
    }
    return result;
  }

  findOne(id: number): Product {
    const product = this.products.find((p) => p.id === id);
    if (!product) {
      throw new NotFoundException(`Khong tim thay san pham voi id=${id}`);
    }
    return product;
  }

  create(dto: CreateProductDto): Product {
    if (!dto.name || dto.price == null || dto.quantity == null) {
      throw new BadRequestException(
        'Vui long cung cap day du name, price, quantity',
      );
    }
    if (Number(dto.price) < 0 || Number(dto.quantity) < 0) {
      throw new BadRequestException('Gia va so luong phai >= 0');
    }
    const nextId =
      this.products.length > 0
        ? Math.max(...this.products.map((p) => p.id)) + 1
        : 1;
    const product: Product = {
      id: nextId,
      sku: dto.sku || `SP-${String(nextId).padStart(3, '0')}`,
      name: dto.name,
      category: dto.category || 'Khac',
      description: dto.description || '',
      price: Number(dto.price),
      cost: dto.cost != null ? Number(dto.cost) : Math.round(Number(dto.price) * 0.75),
      quantity: Number(dto.quantity),
      updated_at: new Date().toISOString(),
    };
    this.products.push(product);
    this.saveData();
    return product;
  }

  update(id: number, dto: UpdateProductDto): Product {
    const product = this.findOne(id);

    if (dto.quantity_change != null) {
      const nextQty = product.quantity + Number(dto.quantity_change);
      if (nextQty < 0) {
        throw new BadRequestException(
          `Khong du ton kho cho "${product.name}" (hien con ${product.quantity}, yeu cau thay doi ${dto.quantity_change})`,
        );
      }
      product.quantity = nextQty;
    } else if (dto.quantity != null || dto.stock != null) {
      const newQty = Number(dto.quantity ?? dto.stock);
      if (Number.isNaN(newQty) || newQty < 0) {
        throw new BadRequestException('So luong ton kho khong hop le (phai >= 0)');
      }
      product.quantity = newQty;
    }

    if (dto.name != null) product.name = dto.name;
    if (dto.category != null) product.category = dto.category;
    if (dto.description != null) product.description = dto.description;
    if (dto.price != null) {
      if (Number(dto.price) < 0) {
        throw new BadRequestException('Gia ban phai >= 0');
      }
      product.price = Number(dto.price);
    }
    if (dto.cost != null) {
      if (Number(dto.cost) < 0) {
        throw new BadRequestException('Gia goc phai >= 0');
      }
      product.cost = Number(dto.cost);
    }

    product.updated_at = new Date().toISOString();
    this.saveData();
    return product;
  }

  remove(id: number): { deleted: boolean; id: number } {
    const index = this.products.findIndex((p) => p.id === id);
    if (index === -1) {
      throw new NotFoundException(`Khong tim thay san pham voi id=${id}`);
    }
    this.products.splice(index, 1);
    this.saveData();
    return { deleted: true, id };
  }
}

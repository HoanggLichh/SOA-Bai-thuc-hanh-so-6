const assert = require('assert');

const PRODUCT_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:3001';
const ORDER_URL = process.env.ORDER_SERVICE_URL || 'http://localhost:3002';
const REPORT_URL = process.env.REPORT_SERVICE_URL || 'http://localhost:3003';
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://localhost:3000';

async function req(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(`${method} ${url} failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return { status: res.status, data };
}

async function run() {
  console.log('--- BAT DAU KIEM THU QUY TRINH BAI THUC HANH SO 6 ---\n');

  // Reset du lieu sach truoc khi test
  await req('POST', `${GATEWAY_URL}/api/workflow/reset-demo`);
  console.log('[OK] Reset du lieu mau cho 3 dich vu');

  // 1. GET localhost:3001/products
  const pRes = await req('GET', `${PRODUCT_URL}/products`);
  assert(Array.isArray(pRes.data) && pRes.data.length >= 2, 'Phai co danh sach san pham');
  const p1 = pRes.data[0];
  const p2 = pRes.data[1];
  console.log(`[OK] 1. GET /products -> Tim thay ${pRes.data.length} san pham (chon #${p1.id} ton=${p1.quantity}, #${p2.id} ton=${p2.quantity})`);

  // 2a. POST localhost:3002/orders
  const oRes = await req('POST', `${ORDER_URL}/orders`, {
    customer_name: 'Tran Minh Khoa',
    customer_email: 'khoa.tran@example.com',
  });
  const orderId = oRes.data.id;
  assert(orderId > 0, 'Order ID phai hop le');
  console.log(`[OK] 2a. POST /orders -> Tao don hang #${orderId} (status=${oRes.data.status})`);

  // 2b. POST localhost:3002/order_items
  const itemsRes = await req('POST', `${ORDER_URL}/order_items`, {
    order_id: orderId,
    items: [
      { product_id: p1.id, product_name: p1.name, quantity: 2, unit_price: p1.price, unit_cost: p1.cost },
      { product_id: p2.id, product_name: p2.name, quantity: 3, unit_price: p2.price, unit_cost: p2.cost },
    ],
  });
  const expectedTotal = 2 * p1.price + 3 * p2.price;
  assert.strictEqual(itemsRes.data.order.total_amount, expectedTotal, 'Tong tien don hang phai khop');
  console.log(`[OK] 2b. POST /order_items -> Them 2 dong san pham, total_amount=${expectedTotal}`);

  // 2c. PUT localhost:3001/products/:id
  const u1 = await req('PUT', `${PRODUCT_URL}/products/${p1.id}`, { quantity: p1.quantity - 2 });
  const u2 = await req('PUT', `${PRODUCT_URL}/products/${p2.id}`, { quantity: p2.quantity - 3 });
  assert.strictEqual(u1.data.quantity, p1.quantity - 2);
  assert.strictEqual(u2.data.quantity, p2.quantity - 3);
  console.log(`[OK] 2c. PUT /products/:id -> Cap nhat ton kho (#${p1.id}: ${p1.quantity}->${u1.data.quantity}, #${p2.id}: ${p2.quantity}->${u2.data.quantity})`);

  // 3. PUT localhost:3002/orders/:id
  const compRes = await req('PUT', `${ORDER_URL}/orders/${orderId}`, { status: 'completed' });
  assert.strictEqual(compRes.data.status, 'completed');
  console.log(`[OK] 3. PUT /orders/${orderId} -> status="completed"`);

  // 4a. POST localhost:3003/reports/orders
  const reportItems = [
    { product_id: p1.id, product_name: p1.name, total_sold: 2, revenue: 2 * p1.price, cost: 2 * p1.cost },
    { product_id: p2.id, product_name: p2.name, total_sold: 3, revenue: 3 * p2.price, cost: 3 * p2.cost },
  ];
  const roRes = await req('POST', `${REPORT_URL}/reports/orders`, {
    order_id: orderId,
    customer_name: 'Tran Minh Khoa',
    customer_email: 'khoa.tran@example.com',
    status: 'completed',
    items: reportItems,
  });
  const orderReportId = roRes.data.id;
  assert.strictEqual(roRes.data.revenue, expectedTotal);
  console.log(`[OK] 4a. POST /reports/orders -> Tao bao cao don hang #${orderReportId} (profit=${roRes.data.profit})`);

  // 4b. POST localhost:3003/reports/products
  const rpRes = await req('POST', `${REPORT_URL}/reports/products`, {
    order_id: orderId,
    items: reportItems,
  });
  assert.strictEqual(rpRes.data.updated.length, 2);
  console.log(`[OK] 4b. POST /reports/products -> Cap nhat bao cao cho ${rpRes.data.updated.length} san pham`);

  // 5. GET statistics (all 4 GET report endpoints)
  const g1 = await req('GET', `${REPORT_URL}/reports/orders`);
  assert.strictEqual(g1.data.summary.total_orders, 1);
  const g2 = await req('GET', `${REPORT_URL}/reports/orders/${orderReportId}`);
  assert.strictEqual(g2.data.id, orderReportId);
  const g3 = await req('GET', `${REPORT_URL}/reports/products`);
  assert.strictEqual(g3.data.summary.total_products_tracked, 2);
  const g4 = await req('GET', `${REPORT_URL}/reports/products/${p1.id}`);
  assert.strictEqual(g4.data.product_id, p1.id);
  console.log('[OK] 5. GET /reports/orders, /reports/orders/:id, /reports/products, /reports/products/:id -> Hop le!');

  // 6. Test Workflow Gateway end-to-end (auto_complete = true)
  const wfRes = await req('POST', `${GATEWAY_URL}/api/workflow/checkout`, {
    customer_name: 'Le Thi Hoa',
    customer_email: 'hoa.le@example.com',
    auto_complete: true,
    items: [{ product_id: p1.id, quantity: 1 }],
  });
  assert.strictEqual(wfRes.data.order.status, 'completed');
  assert(wfRes.data.traces.length >= 7, 'Phai ghi nhan duoc toan bo trace goi API');
  console.log(`[OK] 6. Gateway Workflow POST /api/workflow/checkout (auto_complete) -> Don #${wfRes.data.order.id} hoan tat voi ${wfRes.data.traces.length} API calls!`);

  // Kiem tra Web Client HTML tai http://localhost:3000
  const uiRes = await fetch(`${GATEWAY_URL}/`);
  const html = await uiRes.text();
  assert(uiRes.ok && html.includes('SOA Lab 6'), 'Web Client UI phai phuc vu tai http://localhost:3000');
  console.log('[OK] 7. Web Client UI tai http://localhost:3000 hoat dong binh thuong!');

  console.log('\n=== TAT CA KIEM THU DEU PASS 100%! ===');
}

run().catch((err) => {
  console.error('\n[FAIL]', err.message);
  process.exit(1);
});

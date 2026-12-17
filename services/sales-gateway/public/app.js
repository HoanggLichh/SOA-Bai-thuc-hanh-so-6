const state = {
  products: [],
  cart: [], // { product_id, quantity }
  orders: [],
  stats: null,
  traces: [],
};

const fmtVnd = (n) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(n || 0),
  );

const fmtDate = (iso) => {
  if (!iso) return '';
  return new Date(iso).toLocaleString('vi-VN');
};

function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type}`;
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    el.className = 'toast hidden';
  }, 4200);
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg =
      (data && (data.message || data.error)) || `HTTP ${res.status}`;
    throw new Error(Array.isArray(errMsg) ? errMsg.join(', ') : errMsg);
  }
  return data;
}

// --- HEALTH ---
async function loadHealth() {
  try {
    const data = await apiFetch('/api/workflow/health');
    const container = document.getElementById('healthBadges');
    const items = [
      { label: 'Product :3001', ok: data.services.product.ok },
      { label: 'Order :3002', ok: data.services.order.ok },
      { label: 'Report :3003', ok: data.services.report.ok },
    ];
    container.innerHTML = items
      .map(
        (s) => `
        <span class="badge ${s.ok ? 'ok' : 'err'}">
          <span class="dot"></span>${s.label}
        </span>`,
      )
      .join('');
  } catch {
    document.getElementById('healthBadges').innerHTML =
      '<span class="badge err"><span class="dot"></span>Gateway Offline</span>';
  }
}

// --- PRODUCTS & CART ---
async function loadProducts() {
  try {
    state.products = await apiFetch('/api/workflow/products');
    populateCategoryFilter();
    renderProducts();
    renderCart();
  } catch (err) {
    showToast(`Lỗi tải sản phẩm: ${err.message}`, 'error');
  }
}

function populateCategoryFilter() {
  const select = document.getElementById('categoryFilter');
  const current = select.value;
  const cats = [...new Set(state.products.map((p) => p.category))];
  select.innerHTML =
    '<option value="all">Tất cả danh mục</option>' +
    cats.map((c) => `<option value="${c}">${c}</option>`).join('');
  if (cats.includes(current)) select.value = current;
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const cat = document.getElementById('categoryFilter').value;

  const filtered = state.products.filter((p) => {
    const matchCat = cat === 'all' || p.category === cat;
    const matchQ =
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  if (filtered.length === 0) {
    grid.innerHTML =
      '<div class="empty-state">Không tìm thấy sản phẩm phù hợp.</div>';
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const stockClass =
        p.quantity === 0 ? 'out' : p.quantity <= 5 ? 'low' : 'in';
      const stockLabel =
        p.quantity === 0 ? 'Hết hàng' : `Còn ${p.quantity} sp`;
      return `
      <div class="product-card">
        <div>
          <div class="product-top">
            <span class="cat-tag">${p.category}</span>
            <span class="stock-tag ${stockClass}">${stockLabel}</span>
          </div>
          <h3>${p.name}</h3>
          <p class="product-desc">${p.description || ''}</p>
          <div class="price-block">
            <span class="price">${fmtVnd(p.price)}</span>
            <span class="cost-note">Giá gốc: ${fmtVnd(p.cost)}</span>
          </div>
        </div>
        <button
          class="btn btn-primary btn-sm btn-block"
          ${p.quantity <= 0 ? 'disabled' : ''}
          onclick="addToCart(${p.id})"
        >
          ${p.quantity <= 0 ? 'Hết hàng' : '+ Thêm vào giỏ'}
        </button>
      </div>`;
    })
    .join('');
}

window.addToCart = function (productId) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return;
  const existing = state.cart.find((c) => c.product_id === productId);
  const currentQty = existing ? existing.quantity : 0;
  if (currentQty + 1 > product.quantity) {
    showToast(`Sản phẩm "${product.name}" chỉ còn ${product.quantity} trong kho!`, 'error');
    return;
  }
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({ product_id: productId, quantity: 1 });
  }
  renderCart();
};

window.changeCartQty = function (productId, delta) {
  const idx = state.cart.findIndex((c) => c.product_id === productId);
  if (idx === -1) return;
  const product = state.products.find((p) => p.id === productId);
  const nextQty = state.cart[idx].quantity + delta;
  if (nextQty <= 0) {
    state.cart.splice(idx, 1);
  } else if (product && nextQty > product.quantity) {
    showToast(`Vượt quá số lượng tồn kho (${product.quantity})`, 'error');
    return;
  } else {
    state.cart[idx].quantity = nextQty;
  }
  renderCart();
};

function renderCart() {
  const container = document.getElementById('cartItems');
  if (state.cart.length === 0) {
    container.innerHTML =
      '<div class="empty-state">Chưa có sản phẩm nào trong giỏ hàng.</div>';
    document.getElementById('cartTotalQty').textContent = '0';
    document.getElementById('cartTotalPrice').textContent = fmtVnd(0);
    document.getElementById('cartEstProfit').textContent = fmtVnd(0);
    return;
  }

  let totalQty = 0;
  let totalPrice = 0;
  let totalCost = 0;

  container.innerHTML = state.cart
    .map((item) => {
      const p = state.products.find((x) => x.id === item.product_id);
      if (!p) return '';
      totalQty += item.quantity;
      totalPrice += p.price * item.quantity;
      totalCost += p.cost * item.quantity;
      return `
      <div class="cart-item">
        <div class="cart-item-info">
          <strong>${p.name}</strong>
          <span>${fmtVnd(p.price)} × ${item.quantity} = ${fmtVnd(p.price * item.quantity)}</span>
        </div>
        <div class="qty-controls">
          <button class="qty-btn" onclick="changeCartQty(${p.id}, -1)">-</button>
          <strong>${item.quantity}</strong>
          <button class="qty-btn" onclick="changeCartQty(${p.id}, 1)">+</button>
        </div>
      </div>`;
    })
    .join('');

  document.getElementById('cartTotalQty').textContent = String(totalQty);
  document.getElementById('cartTotalPrice').textContent = fmtVnd(totalPrice);
  document.getElementById('cartEstProfit').textContent = fmtVnd(
    totalPrice - totalCost,
  );
}

// --- CHECKOUT SUBMIT ---
document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state.cart.length === 0) {
    showToast('Vui lòng chọn ít nhất 1 sản phẩm trước khi đặt hàng', 'error');
    return;
  }

  const btn = document.getElementById('btnSubmitOrder');
  btn.disabled = true;
  btn.textContent = 'Đang kết nối các dịch vụ...';

  try {
    const payload = {
      customer_name: document.getElementById('customerName').value.trim(),
      customer_email: document.getElementById('customerEmail').value.trim(),
      auto_complete: document.getElementById('autoCompleteCheckbox').checked,
      items: state.cart.map((c) => {
        const p = state.products.find((x) => x.id === c.product_id);
        return {
          product_id: c.product_id,
          quantity: c.quantity,
          unit_price: p ? p.price : undefined,
        };
      }),
    };

    const res = await apiFetch('/api/workflow/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    state.cart = [];
    showToast(res.message, 'success');
    await Promise.all([loadProducts(), loadOrders(), loadReports(), loadTraces()]);
    if (!payload.auto_complete) {
      switchTab('orders');
    } else {
      switchTab('reports');
    }
  } catch (err) {
    showToast(`Lỗi đặt hàng: ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Đặt hàng & Cập nhật tồn kho';
  }
});

// --- ORDERS ---
async function loadOrders() {
  try {
    state.orders = await apiFetch('/api/workflow/orders');
    const pendingCount = state.orders.filter((o) => o.status !== 'completed').length;
    document.getElementById('badgePendingOrders').textContent = String(pendingCount);
    renderOrders();
  } catch (err) {
    showToast(`Lỗi tải đơn hàng: ${err.message}`, 'error');
  }
}

function renderOrders() {
  const container = document.getElementById('ordersList');
  if (!state.orders || state.orders.length === 0) {
    container.innerHTML =
      '<div class="empty-state">Chưa có đơn hàng nào. Hãy sang Tab "1. Mua hàng & Đặt đơn" để tạo đơn đầu tiên!</div>';
    return;
  }

  container.innerHTML = state.orders
    .map((o) => {
      const itemsHtml = (o.items || [])
        .map(
          (i) => `
          <div>
            <span>#${i.product_id} ${i.product_name || ''} × <strong>${i.quantity}</strong> (${fmtVnd(i.unit_price)}/sp)</span>
            <strong>${fmtVnd(i.subtotal)}</strong>
          </div>`,
        )
        .join('');

      const actionBtn =
        o.status !== 'completed'
          ? `<button class="btn btn-success btn-sm" onclick="completeOrder(${o.id})">
               ✓ Xác nhận Thanh toán & Vận chuyển → Tạo Báo cáo
             </button>`
          : `<span class="muted">Đã hoàn tất thanh toán & ghi nhận vào Report Service (:3003)</span>`;

      return `
      <div class="order-card">
        <div class="order-head">
          <div>
            <strong>Đơn hàng #${o.id}</strong> — ${o.customer_name} (${o.customer_email})
            <div class="muted">Tạo lúc: ${fmtDate(o.created_at)}</div>
          </div>
          <span class="status-pill ${o.status}">${o.status}</span>
        </div>
        <div class="order-items-mini">${itemsHtml || '<em>Không có sản phẩm</em>'}</div>
        <div class="order-footer">
          <div>
            Tổng SL: <strong>${o.total_quantity}</strong> • Tổng tiền:
            <strong class="price-highlight">${fmtVnd(o.total_amount)}</strong>
          </div>
          <div>${actionBtn}</div>
        </div>
      </div>`;
    })
    .join('');
}

window.completeOrder = async function (orderId) {
  try {
    const res = await apiFetch(`/api/workflow/orders/${orderId}/complete`, {
      method: 'PUT',
    });
    showToast(res.message, 'success');
    await Promise.all([loadOrders(), loadReports(), loadTraces()]);
    switchTab('reports');
  } catch (err) {
    showToast(`Lỗi hoàn tất đơn #${orderId}: ${err.message}`, 'error');
  }
};

// --- REPORTS ---
async function loadReports() {
  try {
    state.stats = await apiFetch('/api/workflow/statistics');
    renderReports();
  } catch (err) {
    showToast(`Lỗi tải báo cáo: ${err.message}`, 'error');
  }
}

function renderReports() {
  if (!state.stats) return;
  const orderSum = state.stats.order_reports.summary;
  const orderRows = state.stats.order_reports.data || [];
  const productRows = state.stats.product_reports.data || [];

  document.getElementById('kpiOrders').textContent = String(orderSum.total_orders);
  document.getElementById('kpiSold').textContent = String(orderSum.total_items_sold);
  document.getElementById('kpiRevenue').textContent = fmtVnd(orderSum.total_revenue);
  document.getElementById('kpiCost').textContent = fmtVnd(orderSum.total_cost);
  document.getElementById('kpiProfit').textContent = fmtVnd(orderSum.total_profit);
  document.getElementById('kpiMargin').textContent = `Biên lợi nhuận: ${orderSum.profit_margin}%`;

  const pBody = document.getElementById('productReportsBody');
  if (productRows.length === 0) {
    pBody.innerHTML =
      '<tr><td colspan="7" class="empty-state">Chưa có báo cáo sản phẩm nào. Hãy hoàn tất 1 đơn hàng!</td></tr>';
  } else {
    pBody.innerHTML = productRows
      .map(
        (r) => `
      <tr>
        <td>#${r.product_id}</td>
        <td><strong>${r.product_name}</strong></td>
        <td class="num">${r.total_sold}</td>
        <td class="num">${fmtVnd(r.revenue)}</td>
        <td class="num">${fmtVnd(r.cost)}</td>
        <td class="num profit-pos">${fmtVnd(r.profit)} (${r.profit_margin}%)</td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="inspectReport('products', ${r.product_id})">
            Xem JSON
          </button>
        </td>
      </tr>`,
      )
      .join('');
  }

  const oBody = document.getElementById('orderReportsBody');
  if (orderRows.length === 0) {
    oBody.innerHTML =
      '<tr><td colspan="7" class="empty-state">Chưa có báo cáo đơn hàng nào.</td></tr>';
  } else {
    oBody.innerHTML = orderRows
      .map(
        (r) => `
      <tr>
        <td>#${r.id}</td>
        <td>Đơn #${r.order_id ?? '-'}</td>
        <td>${r.customer_name}</td>
        <td class="num">${r.total_sold}</td>
        <td class="num">${fmtVnd(r.revenue)}</td>
        <td class="num profit-pos">${fmtVnd(r.profit)}</td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="inspectReport('orders', ${r.id})">
            Xem JSON
          </button>
        </td>
      </tr>`,
      )
      .join('');
  }
}

window.inspectReport = async function (type, id) {
  try {
    const endpoint = `/api/workflow/reports/${type}/${id}`;
    const data = await apiFetch(endpoint);
    document.getElementById('modalTitle').textContent =
      type === 'orders'
        ? `Chi tiết Báo cáo Đơn hàng #${id}`
        : `Chi tiết Báo cáo Sản phẩm #${id}`;
    document.getElementById('modalEndpoint').textContent =
      `GET http://localhost:3003/reports/${type}/${id}`;
    document.getElementById('modalBody').textContent = JSON.stringify(
      data,
      null,
      2,
    );
    document.getElementById('detailModal').classList.remove('hidden');
    loadTraces();
  } catch (err) {
    showToast(`Không thể tải chi tiết: ${err.message}`, 'error');
  }
};

// --- TRACES ---
async function loadTraces() {
  try {
    state.traces = await apiFetch('/api/workflow/traces');
    document.getElementById('badgeTraceCount').textContent = String(
      state.traces.length,
    );
    renderTraces();
  } catch {
    // ignore
  }
}

function renderTraces() {
  const container = document.getElementById('traceList');
  if (!state.traces || state.traces.length === 0) {
    container.innerHTML =
      '<div class="empty-state">Chưa có lượt gọi API nào được ghi nhận.</div>';
    return;
  }

  container.innerHTML = state.traces
    .map(
      (t) => `
    <div class="trace-item">
      <div class="trace-head">
        <div class="trace-left">
          <span class="method-badge method-${t.method}">${t.method}</span>
          <code>${t.url}</code>
          <span class="badge ${t.status >= 200 && t.status < 300 ? 'ok' : 'err'}">HTTP ${t.status}</span>
        </div>
        <span class="muted">${t.duration_ms} ms • ${fmtDate(t.timestamp)}</span>
      </div>
      <div class="trace-step">${t.step}</div>
      <details class="trace-details">
        <summary>Xem chi tiết Request / Response JSON</summary>
        ${
          t.request_body
            ? `<pre class="json-pre">// Request Body\n${JSON.stringify(t.request_body, null, 2)}</pre>`
            : ''
        }
        <pre class="json-pre">// Response Body\n${JSON.stringify(t.response_body, null, 2)}</pre>
      </details>
    </div>`,
    )
    .join('');
}

// --- TABS & EVENTS ---
function switchTab(tabName) {
  document
    .querySelectorAll('.tab-btn')
    .forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  document
    .querySelectorAll('.tab-panel')
    .forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.getElementById('searchInput').addEventListener('input', renderProducts);
document.getElementById('categoryFilter').addEventListener('change', renderProducts);
document.getElementById('btnClearCart').addEventListener('click', () => {
  state.cart = [];
  renderCart();
});
document.getElementById('btnRefreshOrders').addEventListener('click', loadOrders);
document.getElementById('btnRefreshReports').addEventListener('click', loadReports);
document.getElementById('btnRefreshTraces').addEventListener('click', loadTraces);
document.getElementById('btnCloseModal').addEventListener('click', () => {
  document.getElementById('detailModal').classList.add('hidden');
});
document.querySelector('.modal-backdrop').addEventListener('click', () => {
  document.getElementById('detailModal').classList.add('hidden');
});

document.getElementById('btnResetDemo').addEventListener('click', async () => {
  if (!confirm('Khôi phục toàn bộ sản phẩm mẫu và xóa các đơn hàng/báo cáo test?')) {
    return;
  }
  try {
    await apiFetch('/api/workflow/reset-demo', { method: 'POST' });
    state.cart = [];
    showToast('Đã khôi phục dữ liệu mẫu cho cả 3 dịch vụ!', 'success');
    await Promise.all([loadProducts(), loadOrders(), loadReports(), loadTraces()]);
  } catch (err) {
    showToast(`Lỗi reset: ${err.message}`, 'error');
  }
});

// --- INIT ---
async function init() {
  await loadHealth();
  await Promise.all([loadProducts(), loadOrders(), loadReports(), loadTraces()]);
  setInterval(loadHealth, 15000);
}

init();

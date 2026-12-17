const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const services = [
  { name: 'PRODUCT', script: path.join(rootDir, 'dist/services/product-service/src/main.js') },
  { name: 'ORDER', script: path.join(rootDir, 'dist/services/order-service/src/main.js') },
  { name: 'REPORT', script: path.join(rootDir, 'dist/services/report-service/src/main.js') },
  { name: 'GATEWAY', script: path.join(rootDir, 'dist/services/sales-gateway/src/main.js') },
];

const children = [];

function cleanup() {
  for (const child of children) {
    if (!child.killed) {
      child.kill();
    }
  }
}

async function waitForReady(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch('http://localhost:3000/api/workflow/health');
      if (res.ok) {
        const data = await res.json();
        if (
          data.services.product.ok &&
          data.services.order.ok &&
          data.services.report.ok
        ) {
          return true;
        }
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Timed out waiting for all 4 services to become healthy');
}

async function run() {
  for (const svc of services) {
    const child = spawn(process.execPath, [svc.script], {
      cwd: rootDir,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stderr.on('data', (d) => process.stderr.write(`[${svc.name} ERR] ${d}`));
    children.push(child);
  }

  try {
    await waitForReady();
    console.log('[OK] Ca 4 dich vu (:3000, :3001, :3002, :3003) da san sang!\n');

    // Kiem tra Swagger UI cua ca 4 dich vu
    for (const port of [3000, 3001, 3002, 3003]) {
      const swRes = await fetch(`http://localhost:${port}/api`);
      if (!swRes.ok) {
        throw new Error(`Swagger UI tai http://localhost:${port}/api tra ve HTTP ${swRes.status}`);
      }
    }
    console.log('[OK] Swagger UI hoat dong day du tren ca 4 cong (:3000/api, :3001/api, :3002/api, :3003/api)\n');

    // Chay test-flow.js
    const testProc = spawn(process.execPath, [path.join(__dirname, 'test-flow.js')], {
      cwd: rootDir,
      stdio: 'inherit',
    });

    const exitCode = await new Promise((resolve) => {
      testProc.on('exit', (code) => resolve(code ?? 1));
    });

    if (exitCode !== 0) {
      throw new Error(`test-flow.js exited with code ${exitCode}`);
    }

    // Reset lai du lieu sach de nguoi dung mo len demo tu dau
    await fetch('http://localhost:3000/api/workflow/reset-demo', { method: 'POST' });
    console.log('\n[OK] Da reset du lieu mau sach san sang cho ban su dung!');
  } finally {
    cleanup();
  }
}

run().catch((err) => {
  console.error('[VERIFY FAILED]', err.message);
  cleanup();
  process.exit(1);
});

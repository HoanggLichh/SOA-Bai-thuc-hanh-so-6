const { spawn } = require('child_process');
const path = require('path');

const services = [
  {
    name: 'PRODUCT :3001',
    script: path.resolve(__dirname, '../dist/services/product-service/src/main.js'),
  },
  {
    name: 'ORDER   :3002',
    script: path.resolve(__dirname, '../dist/services/order-service/src/main.js'),
  },
  {
    name: 'REPORT  :3003',
    script: path.resolve(__dirname, '../dist/services/report-service/src/main.js'),
  },
  {
    name: 'GATEWAY :3000',
    script: path.resolve(__dirname, '../dist/services/sales-gateway/src/main.js'),
  },
];

const children = [];

function prefixStream(stream, label, target) {
  let buf = '';
  stream.on('data', (chunk) => {
    buf += chunk.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() || '';
    for (const line of lines) {
      if (line.trim()) {
        target.write(`[${label}] ${line}\n`);
      }
    }
  });
}

for (const svc of services) {
  const child = spawn(process.execPath, [svc.script], {
    cwd: path.resolve(__dirname, '..'),
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  prefixStream(child.stdout, svc.name, process.stdout);
  prefixStream(child.stderr, svc.name, process.stderr);
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${svc.name}] exited with code ${code}`);
    }
  });
  children.push(child);
}

console.log('===============================================================');
console.log(' SOA LAB 6 - Dang khoi dong 4 dich vu NestJS...');
console.log(' - Web Client UI:   http://localhost:3000');
console.log(' - Gateway Swagger: http://localhost:3000/api');
console.log(' - Product Swagger: http://localhost:3001/api');
console.log(' - Order Swagger:   http://localhost:3002/api');
console.log(' - Report Swagger:  http://localhost:3003/api');
console.log(' Nhan Ctrl+C de dung tat ca dich vu.');
console.log('===============================================================');

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill();
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

import { prisma } from '../src/lib/prisma.js';

// Idempotent seed: upsert by SKU, so running it twice doesn't duplicate products.
// A few products have deliberately low stock to demo inventory limits.
const products = [
  { sku: 'KB-001', name: 'Mechanical Keyboard', description: 'Hot-swappable 75% keyboard with brown switches.', priceCents: 8999, stock: 25 },
  { sku: 'MS-001', name: 'Wireless Mouse', description: 'Ergonomic mouse, 70-day battery life.', priceCents: 3999, stock: 40 },
  { sku: 'MN-001', name: '27" 4K Monitor', description: 'IPS panel, USB-C with 65W power delivery.', priceCents: 32999, stock: 8 },
  { sku: 'HP-001', name: 'Noise-Cancelling Headphones', description: 'Over-ear, 30h battery.', priceCents: 19999, stock: 12 },
  { sku: 'WC-001', name: '1080p Webcam', description: 'Auto-focus webcam with privacy shutter.', priceCents: 5999, stock: 30 },
  { sku: 'DK-001', name: 'USB-C Dock', description: '11-in-1 dock with dual HDMI.', priceCents: 12999, stock: 3 },
  { sku: 'LS-001', name: 'Laptop Stand', description: 'Aluminium, adjustable height.', priceCents: 2999, stock: 50 },
  { sku: 'MP-001', name: 'Desk Mat XL', description: '90x40cm stitched-edge desk mat.', priceCents: 1999, stock: 60 },
  { sku: 'MC-001', name: 'USB Microphone', description: 'Cardioid condenser mic for streaming.', priceCents: 9999, stock: 1 },
  { sku: 'CB-001', name: 'Braided USB-C Cable (2m)', description: '100W, USB 3.2 Gen 2.', priceCents: 1499, stock: 0 },
];

async function main() {
  for (const p of products) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: p,
      create: p,
    });
  }
  console.log(`Seeded ${products.length} products`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

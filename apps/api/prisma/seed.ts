import { prisma } from '../src/lib/prisma.js';

// Cozy New Year 2027 & Christmas gift shop.
// Idempotent: upsert by SKU, so running the seed twice doesn't duplicate products.
// A few products have deliberately low or zero stock to demo inventory limits.
// Images are files on the backend (apps/api/public/images/products), served at /images/products/*.
// The database stores only the URL.
const img = (file: string) => `/images/products/${file}.jpg`;

const products = [
  { sku: 'NP-GLOBE-01', name: 'Snowy Village Snow Globe', description: 'Shake it and watch the snow fall over a tiny glowing village.', priceCents: 2999, stock: 15, imageUrl: img('snow-globe') },
  { sku: 'NP-COCOA-01', name: 'Cozy Cocoa Mug & Marshmallows', description: 'Chunky ceramic mug with a bag of mini marshmallows. Blanket not included.', priceCents: 1999, stock: 40, imageUrl: img('cocoa-mug') },
  { sku: 'NP-TEDDY-01', name: 'Cuddly Christmas Teddy', description: 'Super-soft 30 cm teddy bear. The best hugger at the North Pole.', priceCents: 2499, stock: 3, imageUrl: img('teddy-bear') },
  { sku: 'NP-SWTR-01', name: 'Reindeer Knit Sweater', description: 'Chunky, warm and proudly festive. Unisex fit.', priceCents: 4499, stock: 12, imageUrl: img('reindeer-sweater') },
  { sku: 'NP-LIGHT-01', name: 'Fairy Lights in a Jar', description: '100 warm-white micro LEDs in a glass jar. A tiny jar of magic.', priceCents: 1499, stock: 50, imageUrl: img('fairy-lights') },
  { sku: 'NP-FLUTE-01', name: 'Golden Champagne Flutes', description: 'Set of 2 gold-rimmed glasses for the midnight toast.', priceCents: 3499, stock: 20, imageUrl: img('champagne-flutes') },
  { sku: 'NP-SPARK-01', name: 'Golden Sparklers', description: 'Pack of 20 long-burning sparklers for New Year\'s Eve.', priceCents: 799, stock: 60, imageUrl: img('sparklers') },
  { sku: 'NP-WRTH-01', name: 'Winter Berry Door Wreath', description: 'Pine, pinecones and red berries to welcome every guest.', priceCents: 3999, stock: 8, imageUrl: img('door-wreath') },
  { sku: 'NP-GHOUSE-01', name: 'Gingerbread House Kit', description: 'Pre-baked walls, icing and candy. Build it, decorate it, eat it.', priceCents: 2199, stock: 1, imageUrl: img('gingerbread-house') },
  { sku: 'NP-SOCKS-01', name: 'Fair Isle Christmas Socks', description: 'Soft knit socks with tiny trees and snowflakes, for movie nights by the fire.', priceCents: 999, stock: 70, imageUrl: img('cozy-socks') },
  { sku: 'NP-BAUB-01', name: 'Glitter Bauble Set', description: '24 shatterproof baubles in red, green and gold, glossy and glittery.', priceCents: 2499, stock: 25, imageUrl: img('baubles') },
  { sku: 'NP-PARTY-01', name: 'New Year 2027 Party Box', description: 'Gold streamers, star confetti, poppers and a "Happy New Year" banner for 10 guests.', priceCents: 2799, stock: 0, imageUrl: img('party-box') },
];

async function main() {
  for (const p of products) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: p,
      create: p,
    });
  }

  // Remove products that are no longer in the catalog, but never ones that
  // appear in an order: order history must stay intact.
  const removed = await prisma.product.deleteMany({
    where: {
      sku: { notIn: products.map((p) => p.sku) },
      orderItems: { none: {} },
    },
  });

  console.log(`Seeded ${products.length} products (removed ${removed.count} old ones)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

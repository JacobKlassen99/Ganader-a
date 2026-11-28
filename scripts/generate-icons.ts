import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function generate() {
  const sourcePath = path.resolve(__dirname, '../src/assets/images/ganaderia_logo_1795875126635.jpg');
  const publicDir = path.resolve(__dirname, '../public');

  if (!fs.existsSync(sourcePath)) {
    console.error('Source logo not found at:', sourcePath);
    process.exit(1);
  }

  const sizes = [
    { name: 'icon-192.png', size: 192 },
    { name: 'icon-512.png', size: 512 },
    { name: 'icon-maskable-512.png', size: 512, maskable: true },
    { name: 'apple-touch-icon.png', size: 180 },
    { name: 'favicon.png', size: 64 },
    { name: 'pwa-192x192.png', size: 192 },
    { name: 'pwa-512x512.png', size: 512 },
    { name: 'pwa-maskable-512.png', size: 512, maskable: true },
  ];

  for (const item of sizes) {
    const dest = path.join(publicDir, item.name);
    let pipeline = sharp(sourcePath).resize(item.size, item.size, { fit: 'cover' });
    
    if (item.maskable) {
      const innerSize = Math.round(item.size * 0.8);
      const pad = Math.round((item.size - innerSize) / 2);
      const resizedInner = await sharp(sourcePath)
        .resize(innerSize, innerSize, { fit: 'cover' })
        .toBuffer();

      pipeline = sharp({
        create: {
          width: item.size,
          height: item.size,
          channels: 4,
          background: { r: 27, g: 67, b: 50, alpha: 1 } // #1B4332
        }
      }).composite([{ input: resizedInner, left: pad, top: pad }]);
    }

    await pipeline.png().toFile(dest);
    console.log(`Generated: ${item.name} (${item.size}x${item.size})`);
  }
  console.log('All icons generated successfully!');
}

generate().catch(err => {
  console.error(err);
  process.exit(1);
});

import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const source = path.resolve("src/assets/brand/gotru-logo.webp");
const target = path.resolve("public/icons");
await mkdir(target, { recursive: true });

for (const size of [32, 180, 192, 512]) {
  const inset = Math.round(size * 0.86);
  const logo = await sharp(source)
    .resize(inset, inset, { fit: "inside" })
    .png()
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4,
      background: { r: 8, g: 13, b: 21, alpha: 1 } },
  })
    .composite([{ input: logo, gravity: "centre" }])
    .png()
    .toFile(path.join(target, `gotru-${size}.png`));
}

// A separate padded icon preserves the brand within the maskable safe zone.
const maskable = await sharp(source)
  .resize(280, 280, { fit: "inside" })
  .png()
  .toBuffer();
await sharp({
  create: { width: 512, height: 512, channels: 4,
    background: { r: 8, g: 13, b: 21, alpha: 1 } },
})
  .composite([{ input: maskable, gravity: "centre" }])
  .png()
  .toFile(path.join(target, "gotru-maskable-512.png"));

console.log("GOtru application icons generated.");

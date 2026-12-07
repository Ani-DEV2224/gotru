import sharp from "sharp";
import { stat } from "node:fs/promises";
import path from "node:path";

const directory = path.resolve("src/assets/brand");

const assets = [
  {
    name: "gotru-logo",
    width: 640,
  },
  {
    name: "gotru-wordmark",
    width: 640,
  },
];

function sizeLabel(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

for (const asset of assets) {
  const source = path.join(
    directory,
    `${asset.name}.png`,
  );

  const destination = path.join(
    directory,
    `${asset.name}.webp`,
  );

  const before = (await stat(source)).size;

  await sharp(source)
    .resize({
      width: asset.width,
      withoutEnlargement: true,
      fit: "inside",
    })
    .webp({
      quality: 92,
      alphaQuality: 100,
      effort: 6,
    })
    .toFile(destination);

  const after = (await stat(destination)).size;

  const reduction =
    ((before - after) / before) * 100;

  console.log(`\n${asset.name}`);
  console.log(`Original:  ${sizeLabel(before)}`);
  console.log(`Optimized: ${sizeLabel(after)}`);
  console.log(`Reduction: ${reduction.toFixed(1)}%`);
}

console.log("\nBrand optimization completed.");

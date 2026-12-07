import {
  mkdir,
  readdir,
  copyFile,
} from "node:fs/promises";

import path from "node:path";

const source = path.resolve(
  "node_modules/maplibre-gl/dist",
);

const destination = path.resolve(
  "public/maplibre",
);

await mkdir(destination, {
  recursive: true,
});

const files = await readdir(source);

const modules = files.filter(
  (name) => name.endsWith(".mjs"),
);

if (!modules.includes("maplibre-gl-worker.mjs")) {
  throw new Error(
    "MapLibre worker file not found.",
  );
}

for (const name of modules) {
  await copyFile(
    path.join(source, name),
    path.join(destination, name),
  );

  console.log(`[COPIED] ${name}`);
}

console.log("\nMapLibre worker synchronization completed.");

import { readFile } from "node:fs/promises";

const source = await readFile(
  "src/components/map/RouteMap.tsx",
  "utf8",
);

const match = source.match(
  /const\s+MAP_STYLE\s*=\s*["']([^"']+)["']/,
);

if (!match) {
  throw new Error(
    "Map style URL could not be identified.",
  );
}

const styleUrl = match[1];

async function checkUrl(label, url) {
  console.log(`\nChecking ${label}`);
  console.log(`URL: ${url}`);

  const start = performance.now();

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(20000),
    });

    console.log(
      `HTTP status: ${response.status}`,
    );

    console.log(
      `Response time: ${
        Math.round(performance.now() - start)
      } ms`,
    );

    console.log(
      `Content type: ${
        response.headers.get("content-type")
      }`,
    );

    if (!response.ok) {
      console.log("RESULT: FAILED");
      await response.body?.cancel();
      return null;
    }

    console.log("RESULT: PASSED");

    return response;
  } catch (error) {
    console.log(`RESULT: FAILED`);
    console.log(error.message);

    return null;
  }
}

console.log("GOtru geographic map diagnostics");
console.log("================================");

const response = await checkUrl(
  "Configured map style",
  styleUrl,
);

if (!response) {
  process.exitCode = 1;
} else {
  try {
    const style = await response.json();

    console.log(`\nStyle version: ${style.version}`);
    console.log(`Style name: ${style.name}`);
    console.log(
      `Layers: ${style.layers?.length ?? 0}`,
    );

    console.log(
      `Sources: ${
        Object.keys(style.sources ?? {}).length
      }`,
    );

    if (style.version !== 8) {
      throw new Error(
        "Unexpected MapLibre style version.",
      );
    }

    for (const [name, config] of Object.entries(
      style.sources ?? {},
    )) {
      console.log(`\nSource: ${name}`);
      console.log(`Type: ${config.type}`);

      if (config.url) {
        const url = new URL(
          config.url,
          styleUrl,
        );

        if (url.protocol === "https:") {
          const result = await checkUrl(
            `Tile source: ${name}`,
            url,
          );

          await result?.body?.cancel();
        }
      }
    }
  } catch (error) {
    console.error(
      "Style validation failed:",
      error.message,
    );

    process.exitCode = 1;
  }
}

console.log("\nDiagnostics completed.");

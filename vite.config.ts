// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

// Each frame has a six-byte anonymous key, four-byte size and original WebP.
// Expand during build so phones only request the individual scenes they see.
function expandIllustrations() {
  const dir = "public/illustrations-v3.local";
  mkdirSync(dir, { recursive: true });
  const keys = new Set<number>();
  const packs = Array.from({ length: 51 }, (_, i) => {
    const part = String(1 + Math.floor(i / 3)).padStart(2, "0");
    return "scenes-" + part + "-" + (i % 3) + ".bin";
  });
  packs.push("illustrations-18.bin");
  for (const part of packs) {
    const pack = readFileSync(part);
    for (let pos = 0; pos < pack.length;) {
      const key = pack.readUIntBE(pos, 6);
      const size = pack.readUInt32BE(pos + 6);
      pos += 10;
      const frame = pack.subarray(pos, pos + size);
      if (
        key < 2048 ||
        keys.has(key) ||
        frame.length !== size ||
        frame.toString("ascii", 0, 4) !== "RIFF" ||
        frame.toString("ascii", 8, 12) !== "WEBP" ||
        frame.readUInt32LE(4) + 8 !== size
      )
        throw Error("Invalid illustration pack " + part);
      keys.add(key);
      const name = dir + "/" + key + ".webp";
      if (!existsSync(name) || !readFileSync(name).equals(frame)) writeFileSync(name, frame);
      pos += size;
    }
  }
  if (keys.size !== 6588) throw Error("Incomplete illustration set");
  writeFileSync(dir + "/keys.json", JSON.stringify([...keys]));
  return [...keys];
}

const illustrationKeys = expandIllustrations();
export default defineConfig({
  vite: { define: { __ILLUSTRATION_KEYS__: JSON.stringify(illustrationKeys) } },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

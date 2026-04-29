import { build, context } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptDir, "..");
const srcDir = resolve(root, "src");
const distDir = resolve(root, "dist");
const watch = process.argv.includes("--watch");

await rm(distDir, { recursive: true, force: true });
await mkdir(distDir, { recursive: true });

await Promise.all([
  cp(resolve(srcDir, "manifest.json"), resolve(distDir, "manifest.json")),
  cp(resolve(srcDir, "sidepanel.html"), resolve(distDir, "sidepanel.html")),
  cp(resolve(srcDir, "sidepanel.css"), resolve(distDir, "sidepanel.css")),
  cp(resolve(srcDir, "options.html"), resolve(distDir, "options.html")),
  cp(resolve(srcDir, "options.css"), resolve(distDir, "options.css"))
]);

const options = {
  entryPoints: {
    background: resolve(srcDir, "background.ts"),
    content: resolve(srcDir, "content.ts"),
    sidepanel: resolve(srcDir, "sidepanel.ts"),
    options: resolve(srcDir, "options.ts")
  },
  bundle: true,
  outdir: distDir,
  format: "iife",
  target: ["chrome114"],
  sourcemap: true,
  define: {
    "process.env.NODE_ENV": JSON.stringify(watch ? "development" : "production"),
    __APP_BASE_URL__: JSON.stringify(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
    __API_BASE_URL__: JSON.stringify(process.env.API_BASE_URL ?? "http://localhost:4001")
  },
  logLevel: "info"
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("Watching extension source files...");
} else {
  await build(options);
}

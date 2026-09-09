const { execFileSync } = require("node:child_process");
const { existsSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");
const products = require("./products.json");

const outDir = join(__dirname, "..", "public", "products");
mkdirSync(outDir, { recursive: true });

const uniq = [...new Set(products.map((p) => p.img))];
let ok = 0;
uniq.forEach((url, index) => {
  const ext = url.includes("PNG") ? "png" : "jpg";
  const file = join(outDir, `p${index}.${ext}`);
  if (existsSync(file)) {
    ok += 1;
    return;
  }
  try {
    execFileSync("curl", ["-s", "-L", "--max-time", "30", "-o", file, url], { stdio: "ignore" });
    ok += 1;
  } catch {
    console.error(`failed ${index} ${url.slice(0, 80)}`);
  }
});
console.log(`downloaded ${ok}/${uniq.length}`);

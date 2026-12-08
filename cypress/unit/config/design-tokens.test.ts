// @vitest-environment node
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(full, out);
    else if (/\.(tsx?|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe("security headers", () => {
  const netlify = fs.readFileSync(path.join(root, "netlify.toml"), "utf8");
  const nextConfig = fs.readFileSync(path.join(root, "next.config.mjs"), "utf8");

  it("ships the documented headers from netlify.toml", () => {
    expect(netlify).toContain("[[headers]]");
    expect(netlify).toContain('for = "/*"');
    expect(netlify).toContain('Referrer-Policy = "strict-origin-when-cross-origin"');
    expect(netlify).toContain('X-Frame-Options = "DENY"');
    expect(netlify).toContain('X-Content-Type-Options = "nosniff"');
  });

  it("documents a Next-compatible CSP with clickjacking protection", () => {
    expect(netlify).toContain("Content-Security-Policy");
    for (const directive of [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self' https:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ]) {
      expect(netlify).toContain(directive);
    }
  });

  it("mirrors the same map on SSR responses without conflicting with Netlify", () => {
    expect(nextConfig).toContain('NODE_ENV === "production"');
    expect(nextConfig).toContain("Referrer-Policy");
    expect(nextConfig).toContain("frame-ancestors 'none'");
    expect(nextConfig).toContain("X-Frame-Options");
  });
});

describe("contrast tokens", () => {
  it("uses the passing muted token", () => {
    const tailwind = fs.readFileSync(path.join(root, "tailwind.config.cjs"), "utf8");
    const globals = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
    expect(tailwind).toContain('muted: "#9B9BAD"');
    expect(globals).toContain("--muted: #9b9bad");
  });

  it("has no remaining low-contrast muted text or white-on-orange fills", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(path.join(root, "src"))) {
      const lines = fs.readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        if (line.includes("text-[#7A7A8C]")) {
          offenders.push(`${path.relative(root, file)}:${index + 1} muted text token`);
        }
        if (/bg-\[#FF4500\](?!\/)/.test(line) && line.includes("text-white")) {
          offenders.push(`${path.relative(root, file)}:${index + 1} white on #FF4500`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});

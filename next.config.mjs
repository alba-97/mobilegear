/** @type {import('next').NextConfig} */

// Keep this in sync with the `[[headers]]` block in netlify.toml. Netlify adds
// these at the CDN edge; Next also returns them from SSR responses (production
// only, so `next dev` is not constrained by the production CSP). Both copies are
// identical, so browsers see one effective policy rather than two conflicting
// ones.
const SECURITY_HEADERS = [
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  {
    key: "Content-Security-Policy",
    value:
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  },
];

const nextConfig = {
  // Netlify's OpenNext adapter manages the build output itself. Standalone
  // output is only for the Docker image, which sets NEXT_STANDALONE=true.
  ...(process.env.NEXT_STANDALONE === "true" ? { output: "standalone" } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  // Keep the MongoDB driver (and its optional native deps) out of the bundle.
  serverExternalPackages: ["mongodb"],
  ...(process.env.NODE_ENV === "production"
    ? {
        async headers() {
          return [{ source: "/:path*", headers: SECURITY_HEADERS }];
        },
      }
    : {}),
};

export default nextConfig;

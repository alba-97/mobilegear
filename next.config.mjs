/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  // Keep the MongoDB driver (and its optional native deps) out of the bundle.
  serverExternalPackages: ["mongodb"],
};

export default nextConfig;

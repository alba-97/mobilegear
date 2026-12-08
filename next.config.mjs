/** @type {import('next').NextConfig} */
const nextConfig = {
  // Netlify's OpenNext adapter manages the build output itself. Standalone
  // output is only for the Docker image, which sets NEXT_STANDALONE=true.
  ...(process.env.NEXT_STANDALONE === "true" ? { output: "standalone" } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  // Keep the MongoDB driver (and its optional native deps) out of the bundle.
  serverExternalPackages: ["mongodb"],
};

export default nextConfig;


/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@trenchflow/types",
    "@trenchflow/shared",
    "@trenchflow/scoring",
    "@trenchflow/solana",
    "@trenchflow/ui"
  ],
  experimental: {
    typedRoutes: true
  }
};

export default nextConfig;

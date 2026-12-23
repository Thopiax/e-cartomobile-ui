/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@deck.gl/layers",
    "@mapbox/tiny-sdf",
    "@loaders.gl/core",
    "@loaders.gl/worker-utils",
  ],
  webpack: (config) => {
    // The App Router always runs React 19, whose internals Headless UI 1.x reads
    // (behind a guard) for its tabs: warn instead of failing the build
    config.module.rules.push({
      test: /@headlessui[\\/]react[\\/]/,
      parser: { importExportsPresence: "warn" },
    })

    // Fixes warning Critical dependency: the request of a dependency is an expression
    config.module = {
      ...config.module,
      exprContextCritical: false,
    }

    return config
  },
}

module.exports = nextConfig

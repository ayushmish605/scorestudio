import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@scorestudio/shared", "@scorestudio/score-core"],
  webpack: (config, { isServer }) => {
    // Verovio uses WebAssembly — allow async WASM in webpack
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
    };

    if (!isServer) {
      // Verovio's CJS wrapper tries to require 'fs' and 'path' at the top level
      // even though the actual rendering is WASM-based. Stub them out for the
      // browser bundle so webpack doesn't error.
      config.resolve = config.resolve ?? {};
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }

    return config;
  },
};

export default nextConfig;

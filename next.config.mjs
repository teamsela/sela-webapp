/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        remotePatterns: [
          {
            protocol: 'https',
            hostname: 'img.clerk.com',
            port: '',
            pathname: '/**',
          },
        ],
    },
    // pptxgenjs (the Slides export) has a Node-only code path that imports
    // "node:fs" and "node:https". In the browser bundle those are never used:
    // strip the "node:" scheme webpack can't read, and leave the modules out.
    webpack: (config, { isServer, webpack }) => {
        if (!isServer) {
            config.plugins.push(
                new webpack.NormalModuleReplacementPlugin(/^node:/, (resource) => {
                    resource.request = resource.request.replace(/^node:/, "");
                })
            );
            config.resolve.fallback = { ...config.resolve.fallback, fs: false, https: false };
        }
        return config;
    },
};

export default nextConfig;
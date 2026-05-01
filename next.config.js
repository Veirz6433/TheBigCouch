/** @type {import('next').NextConfig} */
const nextConfig = {
  // Agora SDK uses browser globals; keep it client-only
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = [...(config.externals || []), 'agora-rtc-sdk-ng'];
    }
    return config;
  },
};

module.exports = nextConfig;

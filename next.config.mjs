export default function config(phase) {
  return {
    distDir: phase === 'phase-development-server' ? '.next-dev' : '.next',
    reactStrictMode: true,
    output: 'standalone',
    webpack(config) {
      config.resolve.alias.canvas = false;
      return config;
    },
  };
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  basePath: "", // Custom domain serves from the root
  trailingSlash: true,
  images: {
    unoptimized: true, // Required for static exports on GitHub Pages
  },
};

module.exports = nextConfig;

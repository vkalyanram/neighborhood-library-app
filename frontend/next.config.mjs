/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required for the multi-stage Docker build (copies only the minimal
  // production server + its dependencies into the final image)
  output: "standalone",
};

export default nextConfig;

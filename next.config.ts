import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["@libsql/client", "mammoth", "word-extractor"],
  turbopack: { root: import.meta.dirname },
};

export default config;

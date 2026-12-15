import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// VITE_BASE_PATH serves the app under a sub-path, e.g. "/athletelink/" behind a shared nginx
function basePath(value?: string) {
  const trimmed = (value ?? "").trim().replace(/^\/+|\/+$/g, "");
  return trimmed ? `/${trimmed}/` : "/";
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: basePath(loadEnv(mode, process.cwd(), "").VITE_BASE_PATH),
  server: {
    host: "::",
    port: 8080,
    fs: {
      allow: ["..", "./client", "./node_modules"],
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**"],
    },
  },
  build: {
    outDir: "dist/spa",
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./client"),
    },
  },
}));

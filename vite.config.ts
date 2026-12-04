import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { assistant } from "./server/assistant";

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const api: Plugin = {
    name: "local-assistant-api",
    configureServer(server) {
      server.middlewares.use("/api/interpret", async (req, res) => {
        try {
          const chunks: Buffer[] = []; let bytes = 0;
          for await (const chunk of req) { bytes += chunk.length; if (bytes > 20000) { res.statusCode = 413; res.end('{"error":"Request too large."}'); return; } chunks.push(Buffer.from(chunk)); }
          const headers = new Headers();
          if (req.headers.origin) headers.set("origin", req.headers.origin);
          const request = new Request(`http://${req.headers.host}/api/interpret`, { method: req.method, headers, ...(["GET", "HEAD"].includes(req.method ?? "GET") ? {} : { body: Buffer.concat(chunks).toString() }) });
          const result = await assistant(request, env);
          res.statusCode = result.status; result.headers.forEach((v, k) => res.setHeader(k, v)); res.end(await result.text());
        } catch { res.statusCode = 500; res.end('{"error":"Local assistant server failed."}'); }
      });
    },
  };
  return { plugins: [react(), api] };
});

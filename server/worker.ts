import { assistant, type Env } from "./assistant";
export default {
  async fetch(request: Request, env: Env & { ASSETS: { fetch: (request: Request) => Promise<Response> } }) {
    if (new URL(request.url).pathname === "/api/interpret") return assistant(request, env);
    return env.ASSETS.fetch(request);
  },
};

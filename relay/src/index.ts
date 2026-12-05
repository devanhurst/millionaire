import { routePartykitRequest } from "partyserver";

export { Room } from "./room";

interface Env {
  Main: DurableObjectNamespace;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return (
      (await routePartykitRequest(
        request,
        env as unknown as Record<string, DurableObjectNamespace>,
      )) || new Response("Not Found", { status: 404 })
    );
  },
} satisfies ExportedHandler<Env>;

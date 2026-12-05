interface Env {
  ASSETS: Fetcher;
  RELAY: Fetcher;
}

// The site and the relay share one origin: rooms live under /parties/*, so the
// address on screen and every socket use the same host, whatever domain the
// site is served from.
export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/parties/")) return env.RELAY.fetch(request);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

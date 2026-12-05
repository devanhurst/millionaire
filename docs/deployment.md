# Deployment

Two Cloudflare Workers, each deployed by **Workers Builds** on every push to
`main`:

| Worker | Config | What it is |
| --- | --- | --- |
| `millionaire-relay` | `relay/wrangler.toml` | The Durable Object relay. Not public on its own. |
| `millionaire-client` | `client/wrangler.jsonc` | The site: static assets, plus a small Worker (`client/worker/index.ts`) that hands `/parties/*` to the relay over a service binding |

Because the relay is reached through the site, the site's address is the only
address. Rooms, sockets and display links all follow whichever domain serves
the site, with no build setting. Audience voting runs on Hackbox, so it needs
nothing deployed here. The relay must exist before the site
deploys, since the site's service binding names it.

## First-time setup

In the Cloudflare dashboard, **Workers & Pages → Create → Import a repository**,
pick `devanhurst/millionaire`, and create the relay first:

| Setting | `millionaire-relay` | `millionaire-client` |
| --- | --- | --- |
| Project name | `millionaire-relay` | `millionaire-client` |
| Root directory | `/` | `/` |
| Build command | *(leave empty)* | *(leave empty)* |
| Deploy command | `npx wrangler deploy -c relay/wrangler.toml` | `npx wrangler deploy -c client/wrangler.jsonc` |
| Builds for non-production branches | Off | On, with `npx wrangler versions upload -c client/wrangler.jsonc` |

- **Root directory stays `/`.** npm workspaces keep one lockfile at the root,
  and Cloudflare's install runs there.
- **Leave the build command empty.** The site's build lives in the `build`
  block of `client/wrangler.jsonc`, so `wrangler deploy` runs it. Wrangler
  runs that command from the repo root, so it names the workspace with `-w`.
- The relay builds only from `main`: a branch version of a Durable Object
  Worker would share production's rooms, so there is nothing to gain from it.
- If Cloudflare's GitHub app only has access to selected repositories, grant it
  `millionaire`.

The project name must match the `name` in the Worker's config, or the deploy
creates a second Worker.

The site is then live at `https://millionaire-client.<your-subdomain>.workers.dev`.
Open `/control` there to run a game.

## Custom domain

Add it to the `millionaire-client` Worker under **Settings → Domains & Routes → Add →
Custom domain**. Nothing needs rebuilding: room connections and display links
use whatever domain the page is served from.

## By hand

```bash
npx wrangler login
npm run deploy:relay
npm run deploy
```

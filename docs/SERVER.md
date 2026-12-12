# Server

## Running locally

The server (`server/`) is a Node 22 TypeScript app run with `tsx`. It serves the built client and the `/api/*` routes from one origin, and stores data in SQLite through the built-in `node:sqlite`.

```
pnpm install
pnpm build        # build the client into dist/
pnpm server       # http://localhost:8787
```

Check it is up:

```
curl http://localhost:8787/api/health    # {"ok":true}
```

Environment variables, all optional:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8787` | Port to listen on. |
| `DATABASE_PATH` | `data/duelcore.sqlite` | SQLite file. Created, with its folder, on first start. Migrations run on every start. |
| `DIST_DIR` | `dist` | The built client to serve. Unknown page paths fall back to its `index.html`. |
| `HOST` | every interface | Address to listen on. `127.0.0.1` keeps the server to this machine; the Funnel still reaches it. |

For client development, run `pnpm server` and `pnpm dev` side by side: the Vite dev server forwards `/api` to `http://localhost:8787`.

`data/` and `.env` are git-ignored.

## Sign-in

Players sign in with GitHub or Google. The server keeps only the provider, the provider's user ID, a display name and a picture URL. Sessions last 30 days in an HTTP-only cookie, and the database stores only a hash of each session token.

Settings live in `.env` at the repository root, which the server reads on start. Copy `.env.example` to `.env` and fill it in. `.env` is git-ignored: never commit it or paste its secrets anywhere.

| Variable | Meaning |
| --- | --- |
| `PUBLIC_URL` | The address players use, without a trailing slash. Default `http://localhost:$PORT`. OAuth callbacks are built from it, and the session cookie is `Secure` when it is `https`. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | A GitHub OAuth app. GitHub is offered only when both are set. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | A Google OAuth client. Google is offered only when both are set. |
| `ALLOWED_USERS` | Who may sign in, comma separated: `github:<login>` or `google:<verified email>`, case ignored. Empty means nobody. This keeps the preview private while the server is on the internet. |
| `DEV_LOGIN` | `1` adds "Dev Logon" players (Alice, Bob) for testing two accounts on one machine. The server refuses to start with it unless `PUBLIC_URL` is localhost, and the route answers only on localhost. |

### Setting up the OAuth apps

Use the same `PUBLIC_URL` you put in `.env`. You need a separate app for each address (localhost and the Funnel), or you can edit the callback URL when you switch.

- **GitHub:** Settings → Developer settings → OAuth Apps → New OAuth App.
  - Homepage URL: `PUBLIC_URL`.
  - Authorization callback URL: `PUBLIC_URL/api/auth/github/callback`.
  - Generate a client secret.
- **Google:** Google Cloud console → APIs & Services.
  - Set up the OAuth consent screen. External, testing mode is fine, with the players added as test users.
  - Credentials → Create credentials → OAuth client ID → Web application.
  - Authorised redirect URI: `PUBLIC_URL/api/auth/google/callback`.

Restart `pnpm server` after editing `.env`. The start-up line lists the providers it found and how many accounts are allowed.

Testing with two players locally, without OAuth apps:

```
pnpm build
DEV_LOGIN=1 pnpm server
```

Open http://localhost:8787 in two browsers (or a normal and a private window), choose `Start Multiplayer`, and log on as Alice in one and Bob in the other.

## Playing over the Tailscale Funnel

The Funnel gives this machine a public `https://<machine>.<tailnet>.ts.net` address and forwards it to the local server. The address is reachable from the internet, so the `ALLOWED_USERS` list is what keeps the preview private. Don't leave it empty, and don't turn on `DEV_LOGIN` (the server refuses to start with it on a public address anyway).

### One-time setup

1. **Turn on the Funnel for this machine.**
   - HTTPS certificates and the Funnel must be enabled for the tailnet in the Tailscale admin console (DNS → HTTPS certificates; Access controls → the `funnel` node attribute).
   - The first `tailscale funnel` run explains anything that is missing.
2. **Find the address:** `tailscale funnel status` after starting it, or `tailscale status --json | grep DNSName`. That is your `PUBLIC_URL`, with `https://` and no trailing dot or slash.
3. **Register the OAuth apps for that address** (see "Setting up the OAuth apps" above). The callback URLs are:
   - `https://<machine>.<tailnet>.ts.net/api/auth/github/callback`
   - `https://<machine>.<tailnet>.ts.net/api/auth/google/callback`
4. **Fill in `.env`:**

   ```
   PUBLIC_URL=https://<machine>.<tailnet>.ts.net
   HOST=127.0.0.1
   GITHUB_CLIENT_ID=…
   GITHUB_CLIENT_SECRET=…
   GOOGLE_CLIENT_ID=…
   GOOGLE_CLIENT_SECRET=…
   ALLOWED_USERS=github:<you>,github:<friend>,google:<friend@example.com>
   ```

### Each time

```
git pull
pnpm install
pnpm build
pnpm server                 # leave running; the start-up line lists providers and allowed accounts
tailscale funnel --bg 8787  # in another terminal; stays on until reset
```

Check it from outside your tailnet, for example on a phone with mobile data. The game should load, and `Start Multiplayer` should be lit. Then:
1. Log on.
2. `Matches` → `New match`.
3. Send the invite link to your rival. Their account must be on `ALLOWED_USERS`.

To take the game off the internet:

```
tailscale funnel reset
```

The server keeps running on localhost until you stop it with Ctrl+C.

The GitHub Pages build has no server, so multiplayer stays greyed out there. Players use the Funnel address.

### Backups

All match data is the one SQLite file at `DATABASE_PATH`. To back it up, even while the server is running:

```
pnpm backup
```

This writes a consistent copy to `backups/duelcore-<time>.sqlite`. Set `BACKUP_DIR` to put it elsewhere. `backups/` is git-ignored.

To restore:
1. Stop the server.
2. Copy a backup over `data/duelcore.sqlite`.
3. Delete any `data/duelcore.sqlite-wal` and `-shm` files beside it.
4. Start the server again.

### Updating

Pull, `pnpm install`, `pnpm build`, and restart `pnpm server`. Database migrations run on start. Back up first: a migration can't be undone.

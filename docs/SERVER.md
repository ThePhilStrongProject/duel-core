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

For client development, run `pnpm server` and `pnpm dev` side by side: the Vite dev server forwards `/api` to `http://localhost:8787`.

`data/` and `.env` are git-ignored.

# Q-Trace

Q-Trace shows the build records for a post-quantum Solana Layer 2 design.
The included archive has 27 public records captured on 2026-11-30 UTC.
The console labels first-party feed availability and continues to show saved
records if the feed cannot be reached.

## Run locally

Run `node server.cjs` with Node.js 22 or newer and open
`http://127.0.0.1:8000/`. The Console shows the workbench, build details,
activity and progress. Chain, Prompts and Docs provide reference material from
the archive. To browse offline, open `index.html` directly or add `?live=0` to
the console URL.

## Publish new build records

Set `QTRACE_WRITE_TOKEN` to a secret in the server environment before starting
it. Your build producer should send JSON to `PUT /api/builds/<build-id>`
with `Authorization: Bearer <token>` and `Content-Type: application/json`.
Keep the token in the producer and server environments.

On the first request include `subsystem`, `task_slug`, `task_name` and
`status`. Use the same ID for updates, supplying only changed fields. The
status can be `reasoning`, `writing`, `done` or `error`. Optional fields
include `reasoning`, `artifact`, `artifact_kind`, `language`, `model`,
`pass`, `tokens`, `cost_usd`, `stop_reason`, `duration_ms` and `error`.
Artifact kinds are spec, anchor, rust, test and tradeoff. The server assigns timestamps. Use a unique ID for each build, with letters,
digits, underscores or hyphens.

```json
{
  "subsystem": "signatures",
  "task_slug": "sig-scheme-selection",
  "task_name": "Review signature verification",
  "status": "writing",
  "artifact_kind": "spec"
}
```

The console reads `GET /data/builds.json` about every five seconds. Updates
appear without reloading. All records returned by that endpoint are public.

## Deploy

For API publishing, start `node server.cjs` on a host running Node.js 22+.
Set `HOST=0.0.0.0` if the host routes traffic to the process, use the host's
`PORT`, and serve it via HTTPS. Set `QTRACE_DATA_FILE` to a writable file on
a persistent volume and run one server process per data file. The default
path is `data/builds.json`. Keep that path outside a public static directory
if the host serves files independently of the Node server.

For static hosting, publish the repository files containing `index.html`,
`assets/` and `data/`. The read-only console loads `data/builds.json` from
the same site. To publish updates on a static host, update that file with
`{"builds":[...]}` using the same record fields plus `id`, `created_at` and
`updated_at`, then redeploy. The PUT API runs on the Node.js host.

Archive source: https://q-chain.dev/


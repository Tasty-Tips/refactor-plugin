# mini-monorepo

Six small packages: the libraries `core` (formatting and export plugins) and `text` (string
helpers), and the applications `web` (list rendering), `cli` (batch export), `server` (the
order service: an HTTP API, its jobs and its database) and `app` (the phone app that shows
the orders). Tests: `npm test`.

Export plugins live in `packages/core/src/plugins/` and are loaded by name at run time; the
names come from `packages/core/plugins.json`.

## Conventions

- Errors: a function that cannot do what it was asked throws an `Error` whose message is a
  lower-case phrase and the offending value (`unknown exporter: xml`). No function reports a
  failure through its return value.
- A lookup with a defined fallback returns the fallback and does not throw (`mimeOf`).
- Packages import each other through the entry file (`src/index.mjs`). Applications depend
  on libraries, never the other way round.
- Plain JavaScript: a one-line description per export and no type annotations, except
  where a function hands on data that came from outside the process.
- Routes: every route of `server` declares a schema for each input it takes (body, query,
  parameters). Who may call the service is decided by the gateway in front of it.
- Logs: `server` logs `log.<level>(fields, event)`: the ids concerned (and the error as
  `err`) in `fields`, and an event name such as `order.confirmed`. The command line's own
  output goes to standard output and is not logging.
- Only `app` is compiled, because React Native needs it; everything else runs as written.

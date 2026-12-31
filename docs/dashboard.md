# Dashboard

The owner's page for collected posts, in `dashboard/`. What it must do is in the `dashboard` requirements of
`openspec/changes/connect-dashboard`; how it is run is in `dashboard/README.md`.

- `server/` serves the page, the sign-in and the collected posts. The posts are files outside the repository.
- `src/` is the page. Changes are kept on the computer that serves it, in
  `~/.config/gada-dashboard/state.json`, until it is connected to the backend.
- Modules (extraction, address to map, duplicates, pipeline, exporter) are chosen in Configuration.
  Each version says why it failed or found nothing, in the shape of `backend/src/shared/detail.ts` (ARC-09).
- Playground runs the address search and the extractor on one input and changes nothing.

It is not yet in the architecture test, which reads live specs only; `dashboard/server/requirements.test.ts`
checks its requirements until the specs go live.

## Not tested

- DSH-01 Post beside what was read: no test yet
- DSH-02 Only doubtful posts ask for a person: no test yet
- DSH-03 Rooms are settled one by one: no test yet
- DSH-04 One filter for groups: no test yet
- DSH-05 Comparing needs two: no test yet
- DSH-06 Time only where time is kept: no test yet
- DSH-07 Icons say what they mean: no test yet
- DSH-08 Many groups at once: no test yet
- DSH-09 Changes can be undone: no test yet
- DSH-10 An update shows the old value: no test yet
- DSH-11 A failed save is not hidden: no test yet
- DSH-12 Post text never runs: no test yet
- DSH-20 A point is clicked, not typed: seen in the browser
- DSH-29 The address search can be tried: seen in the browser
- DSH-30 The extractor can be tried: seen in the browser

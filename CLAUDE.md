# GadaHome

Specifications are kept with [OpenSpec](https://github.com/Fission-AI/OpenSpec/). Before changing anything, read [openspec/config.yaml](openspec/config.yaml), [openspec/specs/architecture/spec.md](openspec/specs/architecture/spec.md), then the spec of each module you touch and its note at the matching path under `docs/`.

For new behaviour, start a change with the OpenSpec skills in `.claude/skills/` (`/openspec-propose`, then apply and archive). The skills need the command line tool: `npm install -g @fission-ai/openspec@2.5.0` (set `OPENSPEC_TELEMETRY=0` to send no usage data).

Decisions are recorded in the module's note under `docs/`, not in `docs/adr/`. Where another skill says otherwise, [openspec/config.yaml](openspec/config.yaml) wins.

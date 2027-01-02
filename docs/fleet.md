# Fleet

Jobs on several computers, in `fleet/`. What it must do is in the `fleet` requirements of
`openspec/changes/add-crawler-fleet`; how it is used is in `fleet/README.md`.

| Part | What it holds |
| --- | --- |
| `coordinator.ts` | machines, join codes, cards, jobs lent and taken back, items kept once |
| `server.ts` | what workers talk to, and the worker's files for the install scripts |
| `worker.ts`, `buffer.ts`, `cli.ts` | the worker: ask, run, write to disk, deliver |
| `jobs.ts` | the kinds of job. A new kind is added here, and workers are updated |
| `schedule.ts` | when cards and "run now" are open, in Hanoi time |
| `aws-test.ts` | one AWS machine from creation to shutdown |
| `dashboard/server/fleet.ts`, `dashboard/src/Machines.tsx`, `MachineSchedule.tsx` | the Machines page with its Schedule section, and this computer's own worker |

- Each kind says whether it crawls. One that does is never lent to a machine linked to an account (FLT-17), checked
  each time the machine reports. No kind crawls today. A machine that is offline learns of a new link when it reconnects.
- A job's items need an id that is the same when the job runs again, or they are kept twice.
- The coordinator keeps `fleet.json` and `items/<kind>.jsonl` in `collected/fleet/` (`GADA_FLEET_DIR`). Nothing reads
  the items yet.
- A machine is taken for gone after a minute without a report, and reports every 10 seconds.
- The buffer limit is 500 MB (`--limit-mb` at install), and 500 MB of disk is left free (`--spare-mb`).

## Gaps

- The Windows install script was parsed, not run on Windows.
- The AWS test passed in one go on a real account from a Windows PC on 2027-01-02 (`--terminate`, nothing left). A
  Windows worker and Tailscale have not been tried.
- No button creates AWS machines.
- Items are held in memory by id to keep each once; that wants a database when there are millions.
- A worker does not update itself.
- No independent review against the spec.

## Decisions

- 2027-01-02. The Facebook reader is not a job kind, no account is tied to a machine, and nothing is done to get round
  a site's limits: Meta has not given permission for that collection. The dashboard's collector is as it was.
- 2027-01-02. Machines and cards are on a page of their own. The schedule in Configuration belongs to the old
  collector and is unchanged. Passed over: one schedule for both.
- 2027-01-03. The owner asked to see which machine each account belongs to, with crawling blocked. This replaces "no
  account is tied to a machine" above: an account can be linked to one machine, as a label only (`docs/dashboard.md`).
- 2027-01-03. Schedule cards and "run now" are in the one Schedule section of Configuration. They time machine jobs
  only. A card's days open from an icon. While there is one job kind, none is picked or named. This replaces "machines
  and cards are on a page of their own". The collector's timed reading was removed rather than joined to the cards
  (`docs/dashboard.md`). The account a machine is linked to can be changed on the Machines page too.
- 2027-01-03. The owner moved the Schedule section back to the Machines page, and gave each card and "run now" a
  target: all machines, or those linked to chosen accounts. This replaces its place on Configuration above. The
  target only picks machines. The coordinator looks the link up at each report, and no account is sent to a worker.
- 2027-01-02. The design choices and what was passed over are in `openspec/changes/add-crawler-fleet/design.md`.

## Not tested

None.

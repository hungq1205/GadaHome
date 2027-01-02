# Run jobs on several machines

## Why
Work runs on one computer only. The owner wants other machines (Ubuntu, Windows, AWS) to take jobs from one
coordinator, at hours the owner sets, without losing results while the coordinator is off.

## What Changes
- A new module `fleet`: a coordinator, and a worker package that installs on Ubuntu or Windows with a one-time code.
- A Machines page in the dashboard: machines, their state, pause and remove. Schedule cards and "run now" are in
  the Schedule section of the Configuration page.
- One built-in job kind, `sample`, which makes up records. It proves the whole path.
- A script that takes one AWS machine from creation to shutdown with the `sample` job.

Not in this change:
- **Reading Facebook.** The Facebook reader is not a job kind, its logins never reach a worker. (A record-only link
  from an account to a machine came later: DSH-76 and DSH-77.) Meta has not given permission for that collection.
- Anything meant to avoid a site's limits or bans.
- A button in the dashboard that creates AWS machines. The script comes first.

## Capabilities

### New Capabilities
- `fleet`: jobs handed from one coordinator to several machines, at set hours, with results kept until delivered

### Modified Capabilities
None. The Machines page is described in `fleet`, so the dashboard spec, still in `connect-dashboard`, is left as it is.

## Impact
- A second port (3001) on the coordinator, closed to other machines until the owner opens it.
- New files outside the repository: the coordinator's list and results, and a buffer on each worker.
- The Facebook collector of the dashboard and its own schedule do not change.

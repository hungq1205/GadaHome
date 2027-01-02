# Design

| Chosen | Why | Passed over |
| --- | --- | --- |
| Workers ask the coordinator every 10 s over HTTP | no open ports on a worker; one request is heartbeat, renewal and new job | the coordinator pushing; a message queue; a database on each side |
| One file, `fleet.json`, for machines, cards and jobs, and JSON lines for items | a handful of machines; nothing to install | PostgreSQL |
| A top-level folder `fleet/` with no dependencies | a worker needs Node and these files only | part of `backend/`, which brings a database |
| Its own port (3001), apart from the dashboard | opening it to workers opens nothing else | the dashboard's port |
| A key for each machine, got with a one-time code; only hashes are kept | one machine can be removed alone | one shared password |
| Plain HTTP, meant for a private network such as Tailscale, which encrypts | no certificates to manage | HTTPS with a self-made certificate |
| The worker gets its files from the coordinator at install | versions match; no Git on the worker | cloning the repository; an npm package |
| A job says a kind and numbers; the code is in the worker | a stolen coordinator cannot run code on workers through a job | sending scripts |
| A job's hours are sent as time left | a worker's wrong clock does not matter | sending the end time |
| The AWS test reaches the machine with SSH and brings the coordinator to it through a reverse tunnel | no open port at home and no Tailscale account needed for a test | opening a port at home |

An install does not update itself. Running the install line again, without a code, updates it.

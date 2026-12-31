# Connecting a Claude session to Google Colab

Written from the setup that worked in the "Extract structured data from rental posts" thread (CLI version 0.8.1). Anything marked **untried** was not tested. This file holds no tokens or codes, and none should be added.

## Where the tool runs

The `colab` command runs inside the Claude session's own cloud container (Linux), not on the owner's PC. It creates a Colab machine on the owner's Google account and talks to it over HTTPS. Models run only on that machine, never on the owner's computer.

## Install

Needs Python 3.12 or newer and `uv`.

```bash
uv tool install google-colab-cli      # source: github.com/googlecolab/google-colab-cli
export PATH=$HOME/.local/bin:$PATH
colab version
```

"Failed to save token to keyring" warnings are harmless in a container.

## Network

These must be allowed from the session:

- `colab.research.google.com`
- `*.prod.r.colab.dev` (the machine itself, in any region)
- `oauth2.googleapis.com` (`*.googleapis.com` covers it)
- `pypi.org` and `files.pythonhosted.org` (install)

This project's cloud environment already allows them. To change that, open Project settings, Environment, and edit the cloud environment's network access. The Colab machine has its own open internet (GitHub, Hugging Face).

## Sign in (once per container, needs the owner)

The token stays in the container, so a new session or a replaced container has to sign in again. Don't copy `token.json` into the project folder: it gives access to the owner's Google account.

Save this as `signin.py`. It asks only for Colab and the email address. The CLI's built-in sign-in also asks for Cloud and Drive access.

```python
import json, sys, os
from importlib import resources
from google_auth_oauthlib.flow import InstalledAppFlow
from colab_cli.auth import REMOTE_REDIRECT_URI, LEGACY_TOKEN_PATH
SC = ["openid", "https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/colaboratory"]
cfg = json.loads(resources.files("colab_cli").joinpath("oauth_config.json").read_text())
P = os.path.expanduser("~/.colab-signin-state.json")     # temporary
f = InstalledAppFlow.from_client_config(cfg, SC); f.redirect_uri = REMOTE_REDIRECT_URI
if sys.argv[1] == "url":
    u, _ = f.authorization_url(prompt="consent", token_usage="remote")
    fd = os.open(P, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600); os.write(fd, json.dumps({"v": f.code_verifier}).encode()); print(u)
else:
    f.code_verifier = json.load(open(P))["v"]; f.oauth2session.scope = None
    t = f.fetch_token(code=sys.stdin.read().strip()); f.oauth2session.scope = t.get("scope")
    os.makedirs(os.path.dirname(LEGACY_TOKEN_PATH), exist_ok=True)
    fd = os.open(LEGACY_TOKEN_PATH, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600); os.write(fd, f.credentials.to_json().encode())
    os.remove(P); print("saved")
```

```bash
PY=$HOME/.local/share/uv/tools/google-colab-cli/bin/python
$PY signin.py url                # send the owner this link
echo 'CODE' | $PY signin.py code # The owner approves in a browser and pastes back the code
colab usage                      # works if sign-in worked
```

(The temporary-file cleanup in this copy of the script is **untried**; the rest is what was used.)

## Use

Add `</dev/null` and a `timeout` so a command can't hang waiting for input.

```bash
colab usage                                  # balance, machines running, GPUs you can ask for
colab sessions                               # every machine on the account
colab new -s NAME --gpu T4                   # T4, L4, G4, A100; leave out --gpu for CPU
colab exec -s NAME --timeout 90 -f job.py    # .py or .ipynb, runs in one long-lived Python kernel
colab upload -s NAME local.tgz /content/local.tgz
colab download -s NAME /content/result.json result.json
colab stop -s NAME                           # always do this when done
```

Use your own session name. Never stop a machine you didn't start.

### Long jobs

`exec` waits for the cell, and the kernel runs one thing at a time. For long work, run this once, then upload job files and read their logs while it runs:

```python
# runner.py : start with  timeout 10 colab exec -s NAME --timeout 6 -f runner.py
import glob, time, os, contextlib, traceback
os.makedirs('/content/jobs', exist_ok=True); seen = set(); print('runner up', flush=True)
while not os.path.exists('/content/jobs/STOP'):
    for f in sorted(glob.glob('/content/jobs/*.py')):
        if f in seen: continue
        seen.add(f); time.sleep(1)
        with open(f[:-3] + '.log', 'w', buffering=1) as L, contextlib.redirect_stdout(L):
            try: exec(open(f).read(), globals())
            except BaseException: traceback.print_exc(file=L)
            print('JOB END', flush=True)
    time.sleep(1)
```

```bash
colab upload -s NAME job1.py /content/jobs/job1.py
colab download -s NAME /content/jobs/job1.log job1.log
```

The command that starts the runner times out on purpose, and the loop keeps running on the machine.

## Keeping the machine

**Plan on a T4 machine lasting only about 20 minutes.** On Dec 24, machines made by the CLI were closed 19 to 24 minutes after creation, four times in the middle of work. A busy kernel did not prevent it, and neither did pinging `https://colab.research.google.com/tun/m/<endpoint>/keep-alive/` once a minute with the header `X-Colab-Tunnel: Google` (the pings answered "ok"). The cause is unknown.

- Keep each job under about 18 minutes, or make it resumable.
- Save every few minutes and copy each save off the machine as soon as it exists.
- A web page can't attach to a machine the CLI made (it shows as "Unknown notebook"). The page must also be signed in to the same Google account as the CLI (the tomatouuu123 one).
- A running machine costs compute units until you stop it.

## What goes wrong

- **"Allocation refused" or 503:** no capacity for that GPU. A100 was often refused. Try L4, then T4. H100 is not available on this account.
- **A paid machine you can't see by name:** if `colab new` is killed by a short timeout, Google may still create the machine. `colab sessions` shows it as `[?]` and `colab usage` shows a rate above zero. Either give `new` at least 100 seconds, or attach a name to it (fill in the endpoint shown by `colab sessions`):

```python
# run with the CLI's Python ($PY above)
from colab_cli.common import state
from colab_cli.state import SessionState
a = [x for x in state.client.list_assignments() if x.endpoint == 'ENDPOINT'][0]; i = a.runtime_proxy_info
state.store.add(SessionState(name='NAME', token=i.token, url=i.url, endpoint=a.endpoint, token_expires_at=i.expires_at(),
                             variant='GPU', accelerator=a.accelerator.value, machine_shape='STANDARD'))
```

  (The `accelerator=a.accelerator.value` line is **untried**; `'L4'` was typed by hand.)
- **llama.cpp on the GPU:** use a CUDA release build and add `/usr/lib64-nvidia` to `LD_LIBRARY_PATH`.
- **T4 training:** it has no real bfloat16, so use float16 with gradient scaling.

## A session on the owner's Windows PC

All of this is **untried**. The tool's README says Linux and macOS only.

- The safest route is WSL (Ubuntu inside Windows), then follow the steps above inside it.
- Plain Windows might work for `new`, `exec`, `upload` and `stop`, but don't count on it. The paths above (`$HOME/.local/...`), `</dev/null` and `timeout` are Linux shell and need changing.
- The cloud network settings don't apply there. The PC only needs normal internet access.
- It needs its own sign-in.

A session that runs in the cloud (like this one) needs none of this, even when the owner talks to it from the Windows app.

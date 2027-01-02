# Gada fleet

One computer, the **coordinator**, hands jobs to **workers** at the hours you set, and keeps what they make. The
coordinator is the dashboard; workers are Ubuntu, Windows or AWS machines. Needs Node 22.18 or newer.

The only job today is `sample`, which makes up records. It is there to try the whole path.

## This computer

The computer that runs the dashboard is on the Machines page too, as "This computer". Switch it on to have it take
jobs. It needs no install and works while the dashboard runs.

## Add a machine

1. Start the dashboard (`npm start` in `dashboard/`) and open **Machines**.
2. Choose **Reachable from**. "Private network" needs [Tailscale](https://tailscale.com) on both computers and is the
   safer choice. "Home network" works on one Wi-Fi, unencrypted. On the first use, allow Node through the firewall if asked.
3. Press **Add** and run the shown line on the new machine. The code works once, for 15 minutes.

To update a joined machine, run the same line without the code. To take one out, remove it on the page, then on the
machine: `systemctl --user disable --now gada-worker` (Ubuntu) or `Unregister-ScheduledTask 'Gada worker'` (Windows),
and delete the folder `.gada-worker` in the home folder.

A Windows worker runs while you are signed in and the computer is awake.

## Test an AWS machine

On the computer where `aws` is signed in (it also needs `ssh`):

    node aws-test.ts                          # says the account and region; creates nothing
    node aws-test.ts --account <that account> # creates, installs, runs the sample job, stops the machine
    node aws-test.ts --account <that account> --terminate   # deletes it instead, and everything made for it

The region is Singapore unless `--region` says another. SSH is let in from this computer's addresses only; if it
times out, add the missing one with `--allow <address>`. The machine switches itself off after 45 minutes if this
computer never does. A stopped machine still costs its disk, about $0.80 a month.

## Tests

    npm test

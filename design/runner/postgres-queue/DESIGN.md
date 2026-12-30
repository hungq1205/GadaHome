# Runner: postgres-queue

## Approach

One table. A worker takes the oldest due job and holds it for five minutes. The server looks every ten seconds.

## Inner failures

If the database is away, the error is logged and the next look tries again.

## Limits and makeshift parts

One job at a time. A job longer than five minutes could be taken twice. Done jobs are never cleared, about one a day now. The daily date is Hanoi's.

## Tests and results

Tests pass on made-up jobs. Two servers at once are not tried.

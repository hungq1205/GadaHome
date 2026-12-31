# Shared code Specification

## Purpose
The database connection, the migrations, the request counter and the background job runner that every module may use. It holds no business rules.

## Requirements

### Requirement: Migrations run once
Each migration SHALL run once.

#### Scenario: Started again
- **GIVEN** a migration that already ran
- **WHEN** migrations run again
- **THEN** it is not run a second time

### Requirement: Migrations run in name order
Migrations SHALL run in the order of their names.

#### Scenario: Two new migrations
- **GIVEN** a second migration that needs the table of the first
- **WHEN** migrations run
- **THEN** both are applied

### Requirement: A migration applies completely or not at all
A migration that fails SHALL leave nothing behind.

#### Scenario: A migration that fails
- **GIVEN** a migration with a mistake in its second statement
- **WHEN** migrations run
- **THEN** nothing of it is applied

### Requirement: A dropped connection is survived
A dropped database connection MUST NOT end the server.

#### Scenario: The database restarts
- **GIVEN** an idle connection
- **WHEN** the database closes it
- **THEN** the server keeps running

### Requirement: Counting limits
The counter SHALL count each caller over a minute and over a day.

#### Scenario: Over the day limit
- **GIVEN** a limit of 2 a minute and 3 a day, and a caller let through three times over two minutes
- **WHEN** they ask again later that day
- **THEN** they are refused

### Requirement: A refusal says how long to wait
Once a limit is reached, the counter SHALL say how long to wait.

#### Scenario: Over the minute limit
- **GIVEN** a limit of 2 a minute
- **WHEN** one caller asks a third time
- **THEN** the answer is a wait above 0

### Requirement: One job for a key
Asking for the same kind of job with the same key SHALL make one job.

#### Scenario: Asked twice
- **WHEN** the job `hello` with key `a` is asked for twice
- **THEN** it runs once

### Requirement: Failed jobs are retried
A failed job SHALL be tried again after a longer wait each time.

#### Scenario: A second failure
- **GIVEN** a job that failed once
- **WHEN** it fails again
- **THEN** it waits longer than the first time

### Requirement: Jobs give up after five tries
A job that fails five times SHALL be marked failed.

#### Scenario: A job that keeps failing
- **GIVEN** a job that always fails
- **WHEN** it has been tried five times
- **THEN** it is marked failed with its error

### Requirement: Stopped workers
A job whose worker stopped SHALL be held for 5 minutes and then may be taken again.

#### Scenario: A worker that died
- **GIVEN** a job taken and never finished
- **WHEN** 5 minutes have passed
- **THEN** another worker takes it

### Requirement: Daily jobs
A daily kind of job SHALL be asked for once for each Hanoi date, however often the server restarts.

#### Scenario: Restarted twice
- **GIVEN** the daily job already ran today
- **WHEN** the server restarts
- **THEN** it is not run again

### Requirement: Database away
The runner SHALL keep looking for jobs after the database was away.

#### Scenario: The database comes back
- **GIVEN** the database is away
- **WHEN** it returns
- **THEN** jobs run again

### Requirement: Jobs know nothing of listings
The runner MUST NOT hold business rules.

#### Scenario: A new kind of job
- **WHEN** a module adds a kind of job
- **THEN** it runs with no change to the runner

### Requirement: Handlers are safe to repeat
A job handler SHALL be safe to run again, because a job may be taken twice.

#### Scenario: Taken again
- **GIVEN** a job whose worker stopped half way
- **WHEN** it is taken again
- **THEN** running it a second time does no harm

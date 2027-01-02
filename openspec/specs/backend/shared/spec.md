# Shared code Specification

## Purpose
The database connection, the migrations, the request counter, the background job runner and the check of the data files that every module may use. It holds no business rules.

This section is the big picture. The numbers, such as SHA-01, point to the requirements below, which hold the detail.

**The life of a background job**

```mermaid
%%{init: {'theme': 'neutral'}}%%
stateDiagram-v2
    direction LR
    [*] --> waiting : asked for, once for each key, 07
    waiting --> taken : a worker takes it
    taken --> done : it worked
    taken --> waiting : it failed, 08
    taken --> failed : fifth try failed or lost, 09
    taken --> taken : lost before that, 10
    done --> [*]
    failed --> [*]
```

| Step | Requirements |
| --- | --- |
| Start up | [SHA-01](#requirement-sha-01-migrations-run-once) Migrations run once<br>[SHA-02](#requirement-sha-02-migrations-run-in-name-order) Migrations run in name order<br>[SHA-03](#requirement-sha-03-a-migration-applies-completely-or-not-at-all) A migration applies completely or not at all<br>[SHA-04](#requirement-sha-04-a-dropped-connection-is-survived) A dropped connection is survived |
| Count requests | [SHA-05](#requirement-sha-05-counting-limits) Counting limits<br>[SHA-06](#requirement-sha-06-a-refusal-says-how-long-to-wait) A refusal says how long to wait |
| Run jobs | [SHA-07](#requirement-sha-07-one-job-for-a-key) One job for a key<br>[SHA-08](#requirement-sha-08-failed-jobs-are-retried) Failed jobs are retried<br>[SHA-09](#requirement-sha-09-jobs-give-up-after-five-tries) Jobs give up after five tries<br>[SHA-10](#requirement-sha-10-stopped-workers) Stopped workers<br>[SHA-11](#requirement-sha-11-daily-jobs) Daily jobs<br>[SHA-12](#requirement-sha-12-database-away) Database away<br>[SHA-13](#requirement-sha-13-jobs-know-nothing-of-listings) Jobs know nothing of listings<br>[SHA-14](#requirement-sha-14-handlers-are-safe-to-repeat) Handlers are safe to repeat |
| Check a data file | [SHA-15](#requirement-sha-15-a-data-file-says-what-it-is) A data file says what it is<br>[SHA-16](#requirement-sha-16-one-broken-entry-is-left-out-alone) One broken entry is left out alone<br>[SHA-17](#requirement-sha-17-a-wrong-value-is-never-guessed) A wrong value is never guessed<br>[SHA-18](#requirement-sha-18-text-from-a-file-cannot-do-harm) Text from a file cannot do harm |

## Requirements

### Requirement: SHA-01 Migrations run once
Each migration SHALL run once.

#### Scenario: Started again
- **GIVEN** a migration that already ran
- **WHEN** migrations run again
- **THEN** it is not run a second time

### Requirement: SHA-02 Migrations run in name order
Migrations SHALL run in the order of their names.

#### Scenario: Two new migrations
- **GIVEN** a second migration that needs the table of the first
- **WHEN** migrations run
- **THEN** both are applied

### Requirement: SHA-03 A migration applies completely or not at all
A migration that fails SHALL leave nothing behind.

#### Scenario: A migration that fails
- **GIVEN** a migration with a mistake in its second statement
- **WHEN** migrations run
- **THEN** nothing of it is applied

### Requirement: SHA-04 A dropped connection is survived
A dropped database connection MUST NOT end the server.

#### Scenario: The database restarts
- **GIVEN** an idle connection
- **WHEN** the database closes it
- **THEN** the server keeps running

### Requirement: SHA-05 Counting limits
The counter SHALL count each caller over a minute and over a day.

#### Scenario: Over the day limit
- **GIVEN** a limit of 2 a minute and 3 a day, and a caller let through three times over two minutes
- **WHEN** they ask again later that day
- **THEN** they are refused

### Requirement: SHA-06 A refusal says how long to wait
Once a limit is reached, the counter SHALL say how long to wait.

#### Scenario: Over the minute limit
- **GIVEN** a limit of 2 a minute
- **WHEN** one caller asks a third time
- **THEN** the answer is a wait above 0

### Requirement: SHA-07 One job for a key
Asking for the same kind of job with the same key SHALL make one job.

#### Scenario: Asked twice
- **WHEN** the job `hello` with key `a` is asked for twice
- **THEN** it runs once

### Requirement: SHA-08 Failed jobs are retried
A failed job SHALL be tried again after a longer wait each time.

#### Scenario: A second failure
- **GIVEN** a job that failed once
- **WHEN** it fails again
- **THEN** it waits longer than the first time

### Requirement: SHA-09 Jobs give up after five tries
A job that fails five times SHALL be marked failed.

#### Scenario: A job that keeps failing
- **GIVEN** a job that always fails
- **WHEN** it has been tried five times
- **THEN** it is marked failed with its error

### Requirement: SHA-10 Stopped workers
A job whose worker stopped SHALL be held for 5 minutes and then may be taken again.

#### Scenario: A worker that died
- **GIVEN** a job taken and never finished
- **WHEN** 5 minutes have passed
- **THEN** another worker takes it

### Requirement: SHA-11 Daily jobs
A daily kind of job SHALL be asked for once for each Hanoi date, however often the server restarts.

#### Scenario: Restarted twice
- **GIVEN** the daily job already ran today
- **WHEN** the server restarts
- **THEN** it is not run again

### Requirement: SHA-12 Database away
The runner SHALL keep looking for jobs after the database was away.

#### Scenario: The database comes back
- **GIVEN** the database is away
- **WHEN** it returns
- **THEN** jobs run again

### Requirement: SHA-13 Jobs know nothing of listings
The runner MUST NOT hold business rules.

#### Scenario: A new kind of job
- **WHEN** a module adds a kind of job
- **THEN** it runs with no change to the runner

### Requirement: SHA-14 Handlers are safe to repeat
A job handler SHALL be safe to run again, because a job may be taken twice.

#### Scenario: Taken again
- **GIVEN** a job whose worker stopped half way
- **WHEN** it is taken again
- **THEN** running it a second time does no harm

### Requirement: SHA-15 A data file says what it is
A homes or places file that does not name its format and a known version SHALL be refused whole.

#### Scenario: The wrong file
- **WHEN** a places file is read as a homes file
- **THEN** it is refused

### Requirement: SHA-16 One broken entry is left out alone
An entry that lacks its identity or a known kind, or repeats an earlier one, SHALL be left out with the reason, and the others kept.

#### Scenario: A home with no post id
- **GIVEN** a file with a good home and a home with no post id
- **WHEN** it is checked
- **THEN** the good one is kept

### Requirement: SHA-17 A wrong value is never guessed
A value of the wrong type SHALL be left unknown or kept as written.

#### Scenario: A hidden price
- **WHEN** a home has the price `5x`
- **THEN** it has no price, and `5x` is kept as written

### Requirement: SHA-18 Text from a file cannot do harm
The check SHALL remove phone numbers from text a card shows, markup characters from place names, and links that are not web links.

#### Scenario: A hostile place
- **WHEN** a place name holds a tag and a phone number
- **THEN** neither reaches the name

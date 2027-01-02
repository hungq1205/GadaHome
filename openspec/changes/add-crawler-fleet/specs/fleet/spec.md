# Spec Delta

## Purpose
One computer, the coordinator, hands jobs to other machines, the workers, at the hours the owner sets, and keeps what
they make. A worker asks the coordinator; the coordinator never connects to a worker.

```mermaid
%%{init: {'theme': 'neutral'}}%%
sequenceDiagram
    participant W as Worker
    participant C as Coordinator
    W->>C: join with a one-time code
    C-->>W: its key
    loop every few seconds
        W->>C: my state
        C-->>W: a job, or nothing, or stop
    end
    W->>C: results
    C-->>W: which are saved
    W->>W: delete only those
```

| Step | Requirements |
| --- | --- |
| Who may connect | FLT-01 to FLT-04 |
| What the owner sees and decides | FLT-05 to FLT-08, FLT-18, FLT-19 |
| Lending jobs | FLT-09 to FLT-11 |
| Keeping results | FLT-12 to FLT-14 |
| Safety | FLT-15 to FLT-17 |

## ADDED Requirements

### Requirement: FLT-01 A machine joins with a one-time code
A machine SHALL join with a code that works once and stops working after 15 minutes.

#### Scenario: A code used twice
- **GIVEN** a code that one machine has joined with
- **WHEN** a second machine tries it
- **THEN** it is refused

### Requirement: FLT-02 Only joined machines are answered
The coordinator SHALL refuse jobs and results from a machine without a joined machine's key.

#### Scenario: A made-up key
- **WHEN** results arrive with a key no machine has
- **THEN** nothing is saved

### Requirement: FLT-03 A removed machine is shut out
A removed machine SHALL be refused from then on, and its job SHALL go back to the others.

#### Scenario: Removed while working
- **GIVEN** a machine holding a job
- **WHEN** the owner removes it
- **THEN** another machine can take the job, and the removed one is refused

### Requirement: FLT-04 The coordinator is closed until opened
The coordinator SHALL be reachable from its own computer only until the owner opens it to the home network or the private network.

#### Scenario: First start
- **WHEN** the dashboard starts with no setting
- **THEN** another computer cannot reach the coordinator

### Requirement: FLT-05 The owner sees every machine
Each machine SHALL be shown with whether it is online, its job, what waits on its disk, and why it is paused.

#### Scenario: Gone quiet
- **GIVEN** a machine not heard from for a minute
- **WHEN** the owner looks
- **THEN** it is shown as offline, with when it was last heard from

### Requirement: FLT-06 A paused machine gets no job
A paused machine SHALL finish the job it has and get no new one until resumed.

#### Scenario: Paused and idle
- **GIVEN** a paused machine and a waiting job
- **WHEN** it asks
- **THEN** it gets nothing

### Requirement: FLT-07 Schedule cards say when work runs
The owner SHALL be able to add, change, switch off and remove cards, each with days, a start, an end, a job kind and a target, in Hanoi time. While there is one job kind, the dashboard offers no choice of it and does not name it.

| Card | At 21:30 | At 00:30 the next day |
| --- | --- | --- |
| 20:00 to 22:00 | runs | does not |
| 23:00 to 01:00 | does not | runs |

#### Scenario: Over midnight
- **GIVEN** a card for Monday, 23:00 to 01:00
- **WHEN** it is Tuesday 00:30
- **THEN** its jobs are still handed out

### Requirement: FLT-08 Work can be run now
The owner SHALL be able to run a job kind now for a number of hours, for a target as a card has, and to stop it.

#### Scenario: Two hours
- **WHEN** the owner runs `sample` for 2 hours
- **THEN** its jobs are handed out for the next 2 hours and no longer

### Requirement: FLT-09 Work stops outside its hours
A worker SHALL stop a job when its hours end, even when the coordinator cannot be reached.

#### Scenario: The coordinator is off at closing time
- **GIVEN** a worker with a job that ends at 22:00 and no coordinator
- **WHEN** it is 22:00
- **THEN** the job stops and what it made is kept

### Requirement: FLT-10 A job goes to one machine at a time
A job SHALL be lent to one machine, and held by it for as long as that machine is heard from.

#### Scenario: Two machines, one job
- **GIVEN** one waiting job
- **WHEN** two machines ask
- **THEN** one gets it

### Requirement: FLT-11 A quiet machine's job is lent again
A job whose machine has not been heard from for a minute SHALL go back to the others, and be given up after 3 such losses.

#### Scenario: A machine switched off
- **GIVEN** a machine that took a job and went quiet
- **WHEN** a minute has passed and another asks
- **THEN** the other gets the job

### Requirement: FLT-12 An item is kept once
The coordinator SHALL keep each item once, by its id, however often it arrives.

#### Scenario: The same job twice
- **GIVEN** a job that two machines both finished
- **WHEN** both send their items
- **THEN** each item is kept once and both are told it is saved

### Requirement: FLT-13 Results wait on disk until the coordinator has them
A worker SHALL write results to its disk first and delete only what the coordinator says it saved.

#### Scenario: The coordinator is off
- **GIVEN** no coordinator
- **WHEN** a worker finishes its job and restarts
- **THEN** the results are still there, and are sent once the coordinator is back

### Requirement: FLT-14 A nearly full buffer pauses work
A worker SHALL stop making results, and take no new job, while its buffer is at 80% of its limit or its disk is nearly full.

#### Scenario: A small limit
- **GIVEN** a buffer limit that two items nearly fill and no coordinator
- **WHEN** the job runs
- **THEN** it waits, and goes on once the items are sent

### Requirement: FLT-15 A worker runs only built-in job kinds
A worker SHALL run only job kinds that are part of its own package, and never code sent by the coordinator.

#### Scenario: An unknown kind
- **WHEN** a worker is given a job kind it does not have
- **THEN** it says so and runs nothing

### Requirement: FLT-16 A test machine is shut down
The AWS test SHALL shut its machine down when it ends, also when a step fails.

#### Scenario: A step fails
- **GIVEN** a machine just created
- **WHEN** installing on it fails
- **THEN** the machine is still shut down, and what is left is listed

### Requirement: FLT-17 A linked machine gets no crawling job
A machine linked to an account SHALL get no job of a kind that crawls, and SHALL be told to stop one it holds.

#### Scenario: Linked while crawling
- **GIVEN** a machine running a crawling job
- **WHEN** an account is linked to it and it reports
- **THEN** it is told to stop, and the job goes back to the others

### Requirement: FLT-18 The coordinator's computer is a machine
The computer that runs the coordinator SHALL be on the list of machines, switched off until the owner switches it on, and SHALL not be removable.

#### Scenario: Switched on
- **GIVEN** a waiting job and the coordinator's computer switched off
- **WHEN** the owner switches it on
- **THEN** it takes the job

### Requirement: FLT-19 A target picks the machines
The target of a card or a run is all machines, or those linked to one or more accounts. A targeted job SHALL be lent only to such a machine, checked at each report, and nothing about the account SHALL be sent to it.

#### Scenario: One account's machine
- **GIVEN** a card for account hai, whose machine is the laptop
- **WHEN** another machine asks for work
- **THEN** it gets none of this card's jobs

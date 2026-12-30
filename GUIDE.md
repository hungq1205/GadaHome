# How we design, record and build

## Where things are

| Level | What is true now | Why it is so |
| --- | --- | --- |
| Whole system | `DESIGN.md` | `DECISIONS.md` |
| One module | `DESIGN.md` in its folder | `DECISIONS.md` beside it |
| One version of a module | `<version>.md` beside the code, only when there are two or more | the module's `DECISIONS.md` |

## Rules

1. A lower level may not contradict a higher one. Change the higher one first.
2. Code and its DESIGN.md change together.
3. DESIGN.md holds only what is true now. Replace old text.
4. DECISIONS.md is only added to. To change a choice, add an entry that says what it replaces.
5. Other modules import only a module's `index.ts`. Each kind of data has one module that writes it.

## Writing

Plain words and short sentences. About one page per file. Say what was checked and what was not. Name a stand-in as a stand-in.

The repository is public: no real names, phone numbers, post text or secrets in any committed file, tests included.

## Templates

DESIGN.md:

    # <Module>
    Job: one sentence.
    Takes:
    Gives:
    When it fails:
    Rules it keeps:
    Stand-ins: what is temporary, and what would replace it.
    Not checked:

A DECISIONS.md entry:

    ## <date> <choice in a few words>
    Passed over:
    Why:
    Who: the owner chose it / Claude chose it / assumed, not confirmed
    Look again when:
    Replaces: (only if it does)

## Deciding

Check the principles in the system DESIGN.md. If a choice is hard to undo (stored data, public addresses, anything sent out or paid for), ask the owner and offer options with one recommended. Otherwise choose, record it and carry on.

## Building or changing a module

1. Read the system and module files.
2. Write or update the module's DESIGN.md: job, takes, gives, failure.
3. Build it. Test what DESIGN.md promises.
4. Try it in the running app, not only in tests.
5. Update DESIGN.md, add to DECISIONS.md, and tell the owner what was checked.

## When to update

| What happened | Update |
| --- | --- |
| Behaviour, inputs or outputs changed | that module's DESIGN.md |
| A choice was made or reversed | DECISIONS.md at that level |
| A module was added, removed or given a new job | the system DESIGN.md |
| The way we work changed | this file |

Run `npm test` in `backend/`: it fails when a module folder lacks either file or imports past an `index.ts`.

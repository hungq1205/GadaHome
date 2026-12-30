# How we design, record and build

## Where things are

    design/                          .md files only
      DESIGN.md                      the whole system
      GUIDE.md                       this file
      <module>/MODULE.md             the module's promise
      <module>/<version>/DESIGN.md   how one version keeps it
    backend/src/<module>/ or web/src/<module>/
      index                          the only way in
      <version>/                     the code of one version, same name as in design/

**Which file?** If another module would notice the change, it goes in MODULE.md. If not, in DESIGN.md. Write each thing once.

`npm test` in `backend/` compares the two trees and fails when they do not match. It also fails when a module is used past its `index` file, uses something that is neither a module nor shared code (`backend/src/shared/`, `web/src/lib/`), or when modules use each other in a circle.

## Rules

1. A lower level may not contradict a higher one. Change the higher one first.
2. Code and its design files change together.
3. The text says only what is true now. Replace old text.
4. A Decisions section is only added to. To change a choice, add an entry that says what it replaces.
5. Each kind of data has one module that writes it.
6. Every part is a module, the one that connects the others too. Only the start-up file and shared code are not. The web screens are one module, `web`, with no versions and no `index` file.

## Writing

Plain words and short sentences. About one page per file. Leave out a section that would be empty. Say what was checked and what was not. Name a makeshift part as makeshift.

The repository is public: no real names, phone numbers, post text or secrets in any committed file, tests included.

## Templates

MODULE.md

    # <Module>
    Job: what it does, and what it does not.
    ## Takes and gives
    ## When it fails            what others see
    ## Rules every version follows
    ## Needs                    other modules
    ## Tests every version must pass
    ## Usage
    | Folder | Used | When | With the others |
    (one row for every version: used or not, in which cases, alone, first with a fallback, or compared)
    ## Decisions                about the promise or the usage

DESIGN.md

    # <Module>: <version>
    ## Approach
    ## Steps
    ## Inner failures
    ## Limits and makeshift parts
    ## Libraries, data, services and cost
    ## Tests and results        its own tests, with measured results
    ## Decisions                about its inside

A decision entry

    ### <date> <the choice>
    Passed over:
    Why:
    Who: the owner chose it / Claude chose it / assumed, not confirmed
    Look again when:
    Replaces:                   only if it does

## Deciding

Check the principles in DESIGN.md. If a choice is hard to undo (stored data, public addresses, anything sent out or paid for), ask the owner and offer options with one recommended. Otherwise choose, record it and carry on.

## Building or changing a module

1. Read design/DESIGN.md and the module's files.
2. Write or update MODULE.md. A new version also gets its DESIGN.md and a row under Usage.
3. Build it. The `index` file imports exactly the versions marked used. Test what MODULE.md promises.
4. Try it in the running app, not only in tests.
5. Have a fresh reviewer check it, one that did not write the code. It reads the module's MODULE.md, DESIGN.md and code, and reports only gaps that matter: a promise not kept or not tested, data lost or exposed, another module's data written. Fix them.
6. Update the files and tell the owner what was checked.

## Cleaning up

After each stage, look for code written twice, code nothing uses, and design files that no longer say what is true. Fix or remove them.

## When to update

| What happened | Update |
| --- | --- |
| The promise, inputs or outputs changed | MODULE.md |
| Only the inside of a version changed | that DESIGN.md |
| A version was added, removed, or used differently | MODULE.md Usage, and the `index` file |
| A module was added, removed or given a new job | design/DESIGN.md |
| The way we work changed | this file |

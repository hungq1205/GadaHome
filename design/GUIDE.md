# How we design, record and build

## Where things are

    design/                                   .md files only
      DESIGN.md                               the whole system
      GUIDE.md                                this file
      backend/modules/<module>/MODULE.md      the module's promise (its specification)
      backend/shared/MODULE.md                the shared code's promise
      web/MODULE.md                           the screens
      web/<module>/MODULE.md
      .../<version>/DESIGN.md                 how one version keeps the promise
    backend/src/modules/<module>/             a business area
      index.ts                                the only way in
    backend/src/shared/                       code any module may use
    backend/src/main.ts                       puts it together
    web/src/<module>/
      index.js                                the only way in

A module holds plain files, each named in its MODULE.md. It gets a `<version>/` folder, with the same name in design/ and in the code, only where a second version is expected.

**Which file?** If another module would notice the change, it goes in MODULE.md. If not, and there is a version, in the version's DESIGN.md. Write each thing once.

**Several parts.** A module with more than one part has a `### <part>` heading for each under questions 2 and 3, and each part has its own ID prefix.

## One shape for every file

The system, each module and each version answer the same five questions, as five headings in this order.

| # | Heading | Always shown as | System | Module | Version |
| --- | --- | --- | --- | --- | --- |
| 1 | What is it? | fact card | GadaHome | the module | the version |
| 2 | How does it flow? | one diagram, then what goes in and comes out, then examples | modules connecting | input to output | inner steps |
| 3 | What must be true? | rules table, then what is not met, then limits | principles | the specification | its own rules |
| 4 | What is it made of? | parts table with links one level down | modules | versions and usage | files and data |
| 5 | Why this way? | decision cards | system choices | module choices | inner choices |

A module's specification must be enough to build the module again: requirements that can be tested, exact inputs and outputs (field, type, allowed values, what may be missing), examples with made-up data that were checked by running them, edge cases and failures, what it must never do, and limits (the agreed number or "none agreed", and what was measured).

### Diagrams

Mermaid, `flowchart LR`: input on the left, output on the right. Inputs and outputs are `[/slanted/]`, steps are boxes. A failure is a dotted arrow to a box of class `fail`, drawn below the main line. One diagram for each file, and one for each part of a module with several.

    a[/input/] --> step[what happens] --> b[/output/]
    step -. what went wrong .-> f[/what comes out then/]:::fail

### Rules and IDs

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| ABC-R1 | what must be true | the version rule, module or file that does it | the test that proves it | the decision behind it | ✅ |

- Status: ✅ tested, 🟡 not tested or only in part, ❌ not met yet. An empty cell is `—`.
- Each file's fact card names its `ID` prefix (`LOC`). `R` is a rule of a module or the system, `M` a rule of a version, `D` a decision, `T` a test. A number is never used again for something else.
- A test is named by starting its title with its ID: `test('LOC-T1 ...')`. ✅ needs at least one.
- A test that needs the database only runs when `TEST_DATABASE_URL` is set.
- When the code does not meet a rule, mark it ❌ and say under **Not met yet** what happens, how often, and the smallest fix. Do not weaken the rule.

### Decision cards

    ### ABC-D1 <the choice>
    a two-column table: Date, Situation, Chosen (and why), Evidence, Cost to us, Who, Look again when
    a table: Option, For, Against

Who is "the owner", "Claude" or "assumed, not confirmed". Write reasons as they were at the time; if a reason was not recorded, say "not recorded". A card is only added to. To change a choice, add a new card that says what it replaces.

## Tests of the design

`npm test` in `backend/` fails when:

- `design/` and the code differ: a module, version or Usage row is missing, a backend file is not named in its MODULE.md, or `backend/src/` holds something other than `modules/`, `shared/` and `main.ts`;
- a file lacks one of the five headings or its diagram;
- an ID is defined twice or points nowhere, or a rule says ✅ without a real test;
- a module is used past its `index` file, uses something that is neither a module nor shared code (`backend/src/shared/`, `web/src/lib/`), shared code uses a module, or modules use each other in a circle;
- a table is written by a file that does not own it.

It lists the rules that have no test or are not met, without failing.

## Rules

1. A lower level may not contradict a higher one. Change the higher one first.
2. Code and its design files change together.
3. The text says only what is true now. Replace old text. Decision cards are the exception.
4. Each kind of data has one module that writes it.
5. Backend code belongs to a module or to shared code; only the start-up file is neither. A module is a business area, not a single step. The web screens are one module, `web`, with no versions and no `index` file.

## Writing

Plain words and short sentences. Prefer a table or the diagram to a paragraph. A specification is as long as it needs. Say what was checked and what was not. Name a makeshift part as makeshift.

The repository is public: no real names, phone numbers, post text or secrets in any committed file, tests and examples included.

## Deciding

Check the principles in DESIGN.md. If a choice is hard to undo (stored data, public addresses, anything sent out or paid for), ask the owner and offer options with one recommended. Otherwise choose, record it and carry on.

## Building or changing a module

1. Read design/DESIGN.md and the module's files.
2. Write or update MODULE.md. A new part goes in the module of its business area. A new version also gets its DESIGN.md and a row under Usage.
3. Build it. The `index` file imports exactly the versions marked used. Test what MODULE.md promises.
4. Try it in the running app, not only in tests.
5. Have a fresh reviewer check it, one that did not write the code. It reads the module's MODULE.md, any DESIGN.md and the code, and reports only gaps that matter: a promise not kept or not tested, data lost or exposed, another module's data written. Fix them.
6. Update the files and tell the owner what was checked.

## Cleaning up

After each stage, look for code written twice, code nothing uses, and design files that no longer say what is true. Fix or remove them.

## When to update

| What happened | Update |
| --- | --- |
| The promise, inputs or outputs changed | MODULE.md |
| Only the inside of a version changed | that DESIGN.md |
| A version was added, removed, or used differently | MODULE.md Usage, and the `index` file |
| A file was added to a module or removed | the parts table in its MODULE.md |
| A module was added, removed or given a new job | design/DESIGN.md |
| The way we work changed | this file |

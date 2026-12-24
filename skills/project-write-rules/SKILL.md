---
name: project-write-rules
description: 'Write and maintain the rules that an agent follows in a project: one file for each feature or area in .claude/rules, the exceptions from the rules, and the open points. Works in any web repository, also in one that has only a CLAUDE.md or no rules yet. Use it when the user asks to add, change, split or delete a rule, to describe or document a feature for Claude, to write down a decision, an exception, a known problem or unfinished work, or to create the first rules of a project. Use it also without a request, during the work on a feature: when the change makes a decision that the code does not show, makes a rule false, or adds, moves, renames or deletes files of a feature. Not for a check of the code against the rules: use frontend-rulekeeper:project-review. Not for an audit of the rules: use frontend-rulekeeper:project-audit-rules. Not for JSDoc or a README.'
---

# Write the rules of a project

This skill has the steps to find, write and check a rule, and a form for a project that has none yet.
The project is stronger than the skill: when it has rules about its documents, or rule files in another form, follow them.

Change a file only after the user agrees to the text, unless the user already gave it. A fix that the user selected from a report, with its text, is the agreement.

During the work on a feature, the rules are a part of the change. When the rules of the project let you write them without a question, for example in `.claude/shared/knowledge.md`, write them and show them in the report: the user accepts them together with the code. Without such a rule, show the text at the end of the change and ask one time. An exception, a change of a shared rule and a change of a rule for the whole project, for example `code-style.md` or `workflow.md`, always need a yes first.

## Know the project

Look at what the project has before you write. Don't expect a certain set of files:

| What              | Where to look                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| The main document | `.claude/CLAUDE.md`, then `CLAUDE.md` or `AGENTS.md` in the root, and the documents that it imports or links |
| The rule files    | `.claude/rules`, the `CLAUDE.md` files in subfolders, and each other place that the main document names      |
| How to write      | The documents about the language, the docs and the place of each fact, for example in `.claude` or `docs`    |
| The other lists   | An index of the rules, the exceptions, the open points, a glossary                                           |

Claude usually has the main document and its imports in the context already. Read the ones that aren't there.

A project without `.claude/rules` can keep a short rule in its main document. Propose the folder when the rule belongs to one feature or folder: Claude then loads the rule only for these files. Create it after a yes.

## 1. Find the place

1. Choose the file by the rules of the project about its documents. Without them, a rule of one feature goes into a rule file, and a rule for every task goes into the main document.
2. Tell the user when a fact belongs in another place, for example in the JSDoc or the README, and go on with the other facts.
3. Read the index when there is one, then the rule files near the subject. Change a file that already covers it.
4. A new feature is often a part of a larger feature or an area. Add the rule to the file of that subject, and the new files to its `paths`. Create a rule file only when no file covers the subject.

## 2. Collect the facts

Take them from the code, not from memory or from the name of a folder:

- **Files**: search for the main names of the feature across the whole repository, tests and styles included. Files in other folders that change together with the feature belong to it.
- **Start**: the file from which a reader understands the rest.
- **Connections**: what the imports don't show: an event, a storage key, a route, a setting, a file that a script reads by name.
- **Decisions**: what the user said, and what the code does on purpose. Ask about a reason that you can't see. A false reason is worse than none.

A claim such as "other code reads this key" needs a place that you can name: search for it first. If nothing reads the key, or a limit is stored and never checked, tell the user. It's often a bug: propose a line in the open points, not a rule.

## 3. Write the file

Use the form of the other rule files of the project. When there are none, use the form below. Only the start is fixed, and the rest is free. The text is an example: write the first sentence from your own feature.

```md
---
paths:
  - 'src/cart/**'
  - 'src/api/cart.ts'
---

# Cart

The life of a cart: where it is stored, when it expires, and who can change it.

- Start: [`CartPage.tsx`](../../src/cart/CartPage.tsx)
- Connections: the event `cart:change` updates [`CartIcon.tsx`](../../src/header/CartIcon.tsx)

## Any other title

The decisions, the rules and the limits of the feature.
```

| Part           | Content                                                                                                                                             |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `paths`        | Globs from the root of the repository. Without `paths`, Claude loads the file in every session, so leave it out only when every task needs the rule |
| Title          | The name that people use for the feature                                                                                                            |
| First sentence | What the file covers. It has to make sense alone, because an index shows only this sentence                                                         |
| `Start`        | A link. Leave it out when no file is the start                                                                                                      |
| `Connections`  | Links where a file exists. Leave it out when there are none                                                                                         |

Write what a reader of the code can't know: a limit, a prohibition, the reason of a decision, a hidden connection. Leave out how the code works.

### Split or shorten a file

Do it when the user asks, or propose it when a file has more than 300 lines, or when its parts have different `paths` and a task usually needs only one part. `rules-check.mjs` names the files above the limit.

1. Read how to split, shorten and link in `.claude/shared/documents.md`. When the project doesn't have this file, read `${CLAUDE_PLUGIN_ROOT}/templates/claude/shared/documents.md`.
2. Show the plan and wait for a yes: each new file with its `paths`, its sections and its number of lines, and the links that change.
3. Split first, and move each section with its full text. Check that each file of the old `paths` still has a rule file: run `node "${CLAUDE_PLUGIN_ROOT}/scripts/rules-check.mjs" --files <file>` for some of them.
4. Shorten in a separate step. Show each reason, limit and prohibition that you want to remove, why, and what can go wrong without it. The user decides about each one. A text that only repeats the code needs no question of its own.

## 4. Update the index

Do this step when the project has an index. Without one, propose it when there are many rule files, and create it after a yes.

Follow the form of its lines. By default, the index is `.claude/rules/index.md`, and it has one line for each rule file, in the order of the file names, with the title and the first sentence of the file:

```md
- [Cart](cart.md): The life of a cart: where it is stored, when it expires, and who can change it.
```

For an index in this form, this command adds, changes and removes the lines by the rule files, and keeps each other line:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/template.mjs" index
```

For an index in another form, change the line by hand when you add, rename or delete a file, or change its title or first sentence. After you delete a file, search for links to it.

## Exceptions

An exception is stronger than each other rule, so add one only after the user agrees. Say first what the rule no longer protects in this case, and what a change of the rule itself does instead. Write it in the file of the project for exceptions. When there is none, propose `.claude/rules/exceptions.md`, or a note next to the rule. It's for one case where the rule stays. When the rule is wrong for the whole project, change the rule itself. An exception names the rule, the case and the reason:

```md
- American spelling: use the British spelling in `docs/uk`. The readers of these pages are in the United Kingdom.
```

- When the file has a line such as `The project has no exceptions.`, replace it with the first exception, and put it back after the last one is gone.
- Don't add `paths`: every session needs this file.
- A rule of one feature that contradicts no other rule isn't an exception. It goes into the file of that feature.

## Open points

Write what is wrong or unfinished in the place that the project has for it: a file such as `gaps.md`. When the project uses an issue tracker for it, give the user the text and create no issue yourself. When there is neither, propose `.claude/rules/gaps.md` with three sections:

| Section                  | What goes there                                                          |
| ------------------------ | ------------------------------------------------------------------------ |
| `Known wrong, not fixed` | A bug or a wrong behavior that stays for now                             |
| `Not measured`           | A claim that nobody checked: a limit, a speed, the behavior of a service |
| `Not built`              | A part that is missing on purpose, or not done yet                       |

```md
- The cart never expires: `saveCart` writes `until`, and nothing reads it. [Cart](cart.md)
```

- Write what is open and what follows from it, then a link to the rule file of the feature. If that file already explains the gap, write only a line with the link.
- Don't turn a gap into a task: no plan, no date, no owner.
- Give `gaps.md` a `paths` that names only the file itself. The list grows, and only a plan needs it.

## Check

1. Run the checks of the project for its documents. Their commands are in the main document, usually in a section such as `Commands`, or in the scripts of `package.json`. Read the script first, and run only a check that changes no file.
2. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/rules-check.mjs"`. It checks the globs, the links of each Markdown file, the imports, the index, the commands and the rules of the packages. Fix each problem of your files, and name the others in the report.
3. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/language-check.mjs" --changed HEAD`. It checks the language of the changed texts, and it does nothing in a project without `.claude/shared/language.md`. The results are hints: fix the true ones in your own lines.

   Stop the fixes of steps 1 to 3 after three rounds, and name each problem that stays.

   Without Node, do these checks by hand.

Then tell the user which files changed, which checks ran, and which facts you took from the code without a confirmation.

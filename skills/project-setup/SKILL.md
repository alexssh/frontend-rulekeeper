---
name: project-setup
description: 'Set up a new web project from an empty folder: ask what the user needs, create the project with the scaffold of the selected stack, and fill the documents in .claude. Use it when the user asks to start, create or set up a new site, app, library or service. It also finds out if the folder already has a project and then hands the work to frontend-rulekeeper:project-migrate. Not for a project that already has code, dependencies or documents for an agent: use frontend-rulekeeper:project-migrate. Not for the rule file of one feature: use frontend-rulekeeper:project-write-rules.'
---

# Set up a new project

This skill takes the user from an empty folder to a project that runs, passes its checks and has documents that an agent can work by.
Read [`setup-and-migration.md`](../../references/setup-and-migration.md) before the first step: it has the rules of git, the tools, the documents, the versions and CI. `project-migrate` uses the same file.

`<plugin>` in `setup-and-migration.md` is the folder `${CLAUDE_PLUGIN_ROOT}`. The scripts of the plugin need Node and no other package. When `node` is missing, do the same work by hand and say it in the report.

The skill isn't tied to a framework. The user selects the stack, and the official scaffold of that stack creates the code.

- Talk in the language of the user. Write the files in the language that the user selects in step 2.
- Change nothing before the user agrees to the plan in step 3.
- Follow the section [Git](../../references/setup-and-migration.md#git) from the first step. Don't publish or deploy.
- Never use a flag that removes files of the folder, for example `--overwrite` or `--force` of a scaffold.

## 1. Look at the folder

List all files of the folder, the hidden ones included, before the first question. [A new project or an existing one](../../references/setup-and-migration.md#a-new-project-or-an-existing-one) says which skill does the work.

| What the folder has                                                                                                            | What to do                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Nothing, or only `.git`, a README, a license, `.gitignore`, `.DS_Store`, the files of an editor, `.claude/settings.local.json` | Go on. Keep each of these files                                                                               |
| A `package.json` without `dependencies` and `devDependencies`, and no code                                                     | Go on. Keep its fields, and add the scripts and the dependencies of the scaffold to it. Name this in the plan |
| An existing project by the table of `setup-and-migration.md`                                                                   | Say what you found, then switch to the skill `frontend-rulekeeper:project-migrate`                            |
| Other files, for example images or texts                                                                                       | Ask what they are for. Go on only when they aren't a project                                                  |

A fresh scaffold is code too, so it goes to the migration. Files that this skill created earlier in the same conversation don't count: go on from the step where you stopped.

When the folder is inside another repository, for example a new package of a monorepo, ask the user by the row `A folder inside another repository` of [Git](../../references/setup-and-migration.md#git).

Read the README when there is one. It often answers a part of the questions.

Check the tools too: `node --version` and the package managers. Then find the state of git by the table in [Git](../../references/setup-and-migration.md#git).

## 2. Ask what the user needs

Ask in one message, and propose an answer to each question, so that the user can reply "yes to all". Write the consequences of the answers by [Choices](../../references/setup-and-migration.md#choices). Leave out a question that the user or the README already answered.

1. **The project**: what is it, who uses it, and what is its name?
2. **The type**: a site, an app, a library, or something else?
3. **The stack and the package manager**: propose Vite with TypeScript and npm when the user has no preference. Propose a framework only when the project needs it, and say why in one sentence.
4. **The tools**: TypeScript, a formatter, a linter, tests. Propose the ones that the scaffold of the stack brings, then Prettier and Vitest for what is missing.
5. **The versions**: does the project need versions with a changelog? Propose "no" for a site or an app that deploys each merge, and "yes" for a package on npm or a product that people install. npm needs a version for each publish.
6. **The language of the documents**: in which language are the documents for Claude, the comments and the commits? Propose English, because each model and most contributors read it, and the check of the language knows only English. The shared rules stay in English in each case.
7. **CI and the host**: is the repository on GitHub, and do the checks run there for each pull request? Where does the project run?
8. **The workflow**: how does a change get into the main branch? Ask by [The workflow](../../references/setup-and-migration.md#the-workflow), and propose the standard text of the template.
9. **Git**: only when the folder isn't a repository. Propose `git init -b main`.

Explain a choice in plain words when the user doesn't know the tool. "Not decided yet" is an answer: it goes into `gaps.md`.

## 3. Show the plan

Find the current scaffold command in the official docs of the stack, or run the scaffold with `--help`. Don't write the flags from memory, because they change.

Then show the plan and wait until the user agrees:

```md
**Plan: <project>**

- Project: <what it is, the type, the stack>
- Decisions: <each important choice, with its reason and its main consequence>
- Git: <the branch of the work, and where the commit goes>
- Scaffold: `<the command>`
- Dependencies: <each package that the scaffold doesn't bring, with its purpose>
- Scripts: <the names and the commands>
- Documents: <the template of the plugin, or the tool that creates them>
- Tools: <each tool for the documents or the versions, with its purpose and config, or "none">
- Versions: <the changelog, the scripts and where the last release is, or "none">
- Language: <of the documents, the comments and the commits>
- CI: <the workflow and what starts it, or "none">
- Workflow: <the standard text, or each difference from it: branches, permissions, review, merge, release>
- Permissions: the `ask` rules of the template in `.claude/settings.json`
- Not decided: <the open points, or "none">
```

## 4. Create the project

Prepare git first: the repository or the branch `chore/setup` has to exist before the first file.

**With a scaffold.** Many scaffolds stop or remove files when the folder isn't empty, and `.git` or a README is enough for that. So:

1. Run the scaffold in a new temporary folder outside the repository, with the name of the project and without questions. Don't let it install the dependencies or start a server there.
2. Copy its files into the project, the hidden ones too, but not its `.git` and not `node_modules`.
3. When both have the same file, keep the file of the user. Add the missing lines to `.gitignore`, and ask about each other file.
4. Delete the temporary folder that you created, by its full path.

**Without a scaffold**, for example for a small library: write `package.json` with `name`, `version`, `type` and the scripts, then one entry file with a minimal working example. Add `"private": true` when npm doesn't get the project.

Then, in both cases:

1. Install the dependencies and the tools from the plan. Let the package manager select the versions.
2. Configure each tool with as few settings as possible. Start from the defaults.
3. Write one small test when the project has a test tool. A test command without tests usually fails.
4. Write a short `README.md` when there is none: what the project is, and how to install and start it.
5. Make sure that `.gitignore` has `node_modules`, the folder of the build, `.env`, `.env*.local` and `.claude/settings.local.json`.

Use the usual names for the scripts, because the documents and people look for them:

| Moment      | Scripts                                     |
| ----------- | ------------------------------------------- |
| Development | `dev`, `preview`                            |
| Checks      | `format:check`, `lint`, `typecheck`, `test` |
| Fixes       | `format`, `lint:fix`                        |
| Build       | `build`                                     |

A check changes no file and stops by itself: `vitest run`, not `vitest`.

## 5. Write the documents

Follow these sections of [`setup-and-migration.md`](../../references/setup-and-migration.md), in this order:

1. [Tools](../../references/setup-and-migration.md#tools): only when the plan has a tool.
2. [The template](../../references/setup-and-migration.md#the-template): copy it and fill it, or let the tool create the documents.
3. [Versions](../../references/setup-and-migration.md#versions): by the answer of the user.
4. [The main document](../../references/setup-and-migration.md#the-main-document): it's `.claude/CLAUDE.md` here.
5. [The workflow](../../references/setup-and-migration.md#the-workflow): change `.claude/workflow.md` by the answers of the user.
6. [The code and the JSDoc](../../references/setup-and-migration.md#the-code-and-the-jsdoc): keep the standard text.
7. [CI](../../references/setup-and-migration.md#ci): only when the user wants it.

Claude Code creates `.claude/settings.local.json` when the user allows a command, also during this setup. Keep it. When a tool moves `.claude`, bring the file back right after it.

Leave the other documents as they are, except `exceptions.md` for a project with another [language](../../references/setup-and-migration.md#the-language). The project has no features yet, so it needs no more rule files, and the glossary gets a word only when the user named one with a special meaning.

## 6. Check and finish

1. Add `.claude/shared` to the ignore file of the formatter by [The record](../../references/setup-and-migration.md#the-record). Then run the formatter one time, so that the new files have one style.
2. Run each script of the group `Checks`, then the build. Fix what fails, but don't turn off a check.
3. Run the check of the documents, when a tool brought one, and fix what it shows. Stop the fixes of steps 2 to 4 after three rounds: name each problem that stays in the report and in `gaps.md`, and ask the user.
4. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/rules-check.mjs"`. It finds each `TODO:` that stays, each wrong link, each command that `package.json` doesn't have, and each script without a line in `Commands`. Fix what it shows. Then run `node "${CLAUDE_PLUGIN_ROOT}/scripts/language-check.mjs"` and fix the true problems. When steps 3 and 4 changed a file, run the group `Checks` one more time.
5. Start `dev`, check that the page answers, and stop it. Skip this for a project without a server.
6. Read `CLAUDE.md` and `workflow.md` one more time as a person who doesn't know the project.

Then tell the user, in short:

- what the project has now, and the command that starts it;
- each check with its result, and what you couldn't check;
- what isn't decided yet, from `gaps.md`;
- what to do next: describe the first feature. `frontend-rulekeeper:project-write-rules` writes down its rules, and `frontend-rulekeeper:project-review` checks a change against them.

Then offer the commit by the section [Git](../../references/setup-and-migration.md#git), with the message `Set up the project`.

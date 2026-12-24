# Setup and migration

The steps that `project-setup` and `project-migrate` share: which skill does the work, the choices of the user, the tools, the template of `.claude`, the versions, CI and git. Each skill says when to use a section. The main document is the `CLAUDE.md` of the project, in `.claude` or in the root.

## A new project or an existing one

Both skills decide by this table, so they don't send the user back and forth:

| The folder has                                                                                                                                        | The skill         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Code, also a fresh scaffold                                                                                                                           | `project-migrate` |
| A document for an agent: `CLAUDE.md`, `AGENTS.md`, `.cursorrules`, or any file in `.claude` other than `settings.local.json`                          | `project-migrate` |
| A `package.json` with an entry in `dependencies` or `devDependencies`                                                                                 | `project-migrate` |
| None of these. A `package.json` without both, or a `.claude` with only `settings.local.json`, changes nothing: `npm init` and Claude Code create them | `project-setup`   |

Switch one time at most. When the other skill sent the work to you and the table still disagrees, stop and ask the user.

## Choices

The user often selects here for the whole life of the project, so a proposed answer alone isn't enough. For the stack, a tool, the versions, the language, CI, the main document and a contradiction between two rules:

- Give the proposed answer with its reason, then the consequences of it and of each real alternative, in one sentence each: what the user gets, what it costs, and how hard a later change is.
- Write the consequences for this project, in plain words. Don't write general words such as "more flexible", and say which ones you didn't check.
- Leave the consequences out when the answer is easy to change later, for example the name of a script.
- When the user decided something else than you proposed, name a consequence that the user may not know, one time. Then follow the answer.

The line `Decisions` of the plan repeats each important choice with its main consequence, so that the yes to the plan includes it.

## Tools

A tool can do a part of the work: create the documents, check them, set the version or check a release. The skills work also without one.

- **The user named a tool**: use it. The name is the yes.
- **The user named none**: when a tool helps the project, propose it by [Choices](#choices), with what it does and what it needs. Use it after a yes. After a no, do the work without it.

Ask about a tool in the same message as the other questions of the skill, and name each tool in the plan. When the project doesn't meet a requirement of a tool, for example a version of Node, say it there.

- Read the docs of the tool before the first step with it. Don't write its commands or flags from memory.
- Install it as a dev dependency with the package manager of the project. Run it only as a local command: `./node_modules/.bin/<command>`, or a script of `package.json`. Don't start it with a command that can download a package: a package with the same name can belong to another author.
- Configure it only where the project differs from its defaults.
- Add its check of the documents to the script `lint`, after the linter of the code: `eslint . && <check>`. It's the whole script when there is no other linter. When the script `lint` writes files, add a separate script `lint:docs` instead.

When a tool moves, renames or overwrites files, copy them before it runs. Never delete or overwrite the copy, or a folder that the tool keeps as a copy: it can be the only copy of a file. At the end, tell the user to delete it by hand when everything works. When the tool stops because its copy exists already, ask the user what the copy is.

When the install fails, show the error and ask. Don't copy the files of the tool by hand.

## The template

The folder [`templates/claude`](../templates/claude) of this plugin is the `.claude` of a new project: the main document, the workflow, the shared rules, the rule lists and the settings. `<plugin>` is the folder of this plugin: this file is `<plugin>/references/setup-and-migration.md`. Use the full path in each command.

Copy only the files that the project doesn't have. The command never overwrites a file of the user, and it writes [the record](#the-record):

```bash
node "<plugin>/scripts/template.mjs" copy --main .claude/CLAUDE.md
```

When the main document is `CLAUDE.md` in the root, write `--main CLAUDE.md`. The `CLAUDE.md` of the template then stays out: Claude Code loads both files, and the copy keeps each `TODO:`.

When `settings.json` exists already, add the missing `ask` rules. Each value of the user stays:

```bash
node "<plugin>/scripts/template.mjs" settings
```

Then fill the template:

- `{{name}}` in `CLAUDE.md`: the name of the project.
- `{{rules}}` in `rules/index.md`: run `node "<plugin>/scripts/template.mjs" index`, after the project has its rule files. It writes a line for each one from its title and its first sentence, and keeps the other lines.
- Each `TODO:`: by [The main document](#the-main-document), [The workflow](#the-workflow) and [Versions](#versions).

### The record

The command `copy` writes `.claude/shared/template.json`. The skill `frontend-rulekeeper:project-update-shared` reads it later: it shows which version of the shared rules the project has, so that an update keeps the changes of the user.

- `version`: the version of the plugin.
- `files`: each file of `shared` of the template, with the hash that git gives it. It's the hash of the template file, also when the project keeps its own text: the update then sees the difference and asks.
- `skipped`: each file of `shared` that the project doesn't take, with the reason.

Don't edit the record by hand. Delete the file that the project doesn't take, then run the command below. It stops when another shared file has an open change. Add `--keep <file>` only when the text of the project is the final one:

```bash
node "<plugin>/scripts/template.mjs" record --skip "<file>=<reason>"
```

Don't format the files of `.claude/shared`. Add the folder to the ignore file of the formatter of the project, for example `.prettierignore`, and name it in the plan. A formatted file gets another hash, and the update then sees a change of the user in each file.

Read `shared/language.md`, `shared/knowledge.md` and `shared/documents.md` of the template before you write a document: they say how to write, where a fact goes, and how to form and split a file. Then check the language:

```bash
node "<plugin>/scripts/language-check.mjs"
```

Fix each true problem of the texts that you wrote, in three rounds at most. The results are hints, so leave a sentence when the script is wrong about it. Don't change a text of the user for it without a yes.

The skill `frontend-rulekeeper:project-write-rules` adds the rule files later.

### The language

English is the default. The shared rules stay in English in each project: the plugin updates them, and a translation makes each update a conflict.

When the user selects another language:

- Write in it the text of the main document, the workflow, the rules, the glossary, the open points, `docs`, the JSDoc and the comments.
- Keep the headings of the template and the labels `Start` and `Connections` in English. The shared rules and the scripts find the sections by these names.
- Keep the names in the code in English, unless the project has another custom.
- Write this exception into `.claude/rules/exceptions.md`, in the place of the line `The project has no exceptions.`:

```md
- `language.md`, the language: write the documents, the JSDoc, the comments and the changelog in <language>. The sections `Sentences` and `Grammar` are for English, so follow only their meaning: short sentences and one thought in each. `.claude/shared` and the headings of the template stay in English. The user selected this language.
```

The language of the commits and the pull requests is in `workflow.md`, in `Commit and push` and `Pull request`. Change it there when the user wants another one.

`language-check.mjs` reads only English. It skips a file in another language, and names it.

### The main document

It comes with a `TODO:` in each place that only this project can fill. Replace each one with a fact from the user or from the files.

- **Description**: two or three sentences. What it is, who uses it, what it's built with.
- **Structure**: only what the names of the folders don't say. One or two lines are enough for a small project.
- **Commands**: each script of `package.json` in the group of its moment, in a `bash` block. `rules-check.mjs` names the ones that are not there. Read the command behind a script first: a check that writes files belongs to `Fixes`. Remove the examples and the empty groups.

The paths of the template start in `.claude`. When the main document is `CLAUDE.md` in the root, add `.claude/` to each path of its sections, for example `@.claude/workflow.md`.

Write each open point in `.claude/rules/gaps.md`, for example "The host is not selected". Don't leave it as a `TODO:`, because an agent reads a `TODO:` as a fact.

### The workflow

`.claude/workflow.md` says how a change goes from the branch to the release. The template brings a standard text: a branch for each change, a review and a pull request, and a question before each commit, pull request and merge. It's a start, not a rule of the plugin. The user decides, and the file belongs to the project after the copy: the record doesn't have it, and no update changes it.

Describe the standard way to the user in a few lines, then ask what differs. Leave out a question that the files, the history of git or the user already answered:

1. **Branches**: a branch for each change, one permanent branch such as `dev`, or work in the main branch? What is the main branch?
2. **Permissions**: what can Claude do without a question: a commit, a push, a pull request, a merge?
3. **Review**: when does a review run, and does the project need more steps before a pull request, for example a security review, e2e tests or a check by hand?
4. **Merge**: through a pull request or not, and with a merge commit, a squash or a rebase?
5. **CI**: what starts it, and what does it do after the merge?
6. **Release**: how does a version look, who publishes it, and does a release get a git tag? Only for a project [with versions](#versions).

Then change the text of the file by the answers:

- Change the rule itself. Don't leave the standard rule with an exception next to it, and don't write the difference into `exceptions.md`.
- Change each place that the answer touches: the way of the branches is also in `Permissions`, `Commit and push` and `Merge`.
- Remove a section that the project doesn't use. Without CI, write `The project has no CI. The group "Checks" on the last commit replaces it.`
- Make sure that each skill and command that the file names exists.
- An answer "not decided yet" keeps the standard text, and goes into `gaps.md`.

An `ask` rule of `settings.json` and the hook before a push still ask before a merge and a push to the main branch, also when `workflow.md` permits them. Tell the user when the answers permit one of them. The user can remove the `ask` rule, but not the question of the hook.

### The code and the JSDoc

`.claude/rules/code-style.md` and `.claude/rules/documentation.md` say how to write the code, the JSDoc and the comments. The template brings a standard text. Like `workflow.md`, both files belong to the project after the copy, and no update changes them.

- In a new project, keep the standard text. Tell the user that they can change it.
- When the documents have another [language](#the-language), translate both files.
- In a project with code, compare the text with the rules and the code of the project. When they differ, ask the user which one is right, and change the rule itself. Don't write an exception for it.

## Versions

The section `Release` of `workflow.md` and the group `Release` of the main document have a `TODO:` for this choice.

**Without versions**, also when the user hasn't decided:

- Remove the section `Release` of `workflow.md`, the steps that name it, and the group `Release` in the main document.
- Create no `CHANGELOG.md` and no scripts for a release, and don't bring the subject up again.
- Leave the number in `package.json` as it is. Nobody changes it.

**With versions**:

- Keep the section `Release` of `workflow.md`, change it by the answers, and remove its `TODO:` note.
- Create `CHANGELOG.md` with the title and an empty section `### Unpublished`, when the project has no changelog.
- With a tool for the version or the release: add its scripts, for example `version:bump` and `release:check`.
- Without a tool: the skill `frontend-rulekeeper:project-version` sets the version. Name it in the group `Release`, and write also the steps by hand for a person without the plugin: the new section of the changelog, the number in `package.json` and the lockfile.
- Write the commands into the group `Release` of the main document, and remove its `TODO:`. The order of the steps is in `workflow.md`.

## CI

Only for a repository on GitHub that has no CI, and only when the user wants it. Create one file, `.github/workflows/checks.yml`:

- It starts on a pull request and on a push to the main branch.
- It installs from the lockfile, then runs the scripts of the group `Checks` and the build.
- It has `permissions: contents: read`, and the current major versions of the actions.
- It doesn't deploy, publish or create a tag. Propose that as a separate task when the user needs it.

For another CI service, write the open point in `gaps.md` and offer to help later.

## Git

These rules apply from the start, also before the documents of the project exist. When the project already has a way to work, for example a permanent branch `dev`, follow it instead of `<branch>` and of the pull request below.

`<branch>` is `chore/setup` for a new project and `chore/claude-docs` for a migration.

### Before the work

Look with `git status`, `git log` and `git remote -v`. Run `git fetch` when there is a remote. Handle the rows `A folder inside another repository` and `Changes that are not in a commit` first, then the row of the state.

| The state                              | What to do                                                                                                                                                                                   |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No repository                          | After a yes, run `git init -b main`, then go on as with an empty repository. After a no, skip the commit                                                                                     |
| A repository without commits           | Work in the main branch. No branch can start there before the first commit                                                                                                                   |
| Commits, and the main branch is active | Create `<branch>` from the main branch of the remote: `git switch -c <branch> --no-track <remote>/<main branch>`, for example `origin/main`. Without a remote, start from the local one      |
| Commits, and another branch is active  | Ask: stay in this branch, or create `<branch>` from the main branch. Propose the new branch: the work then gets its own pull request                                                         |
| A folder inside another repository     | Ask: documents for the whole repository, or only for this folder. For the folder, add `--root "<full path of the folder>"` to each command of the plugin scripts. Don't run `git init` there |
| Changes that are not in a commit       | Ask what to do with them, and wait for the answer. Propose a commit, to keep them in the folder, or a stash. Untracked files of an empty folder, such as a README, are a part of the setup   |

A repository can look empty when only its remote has commits, for example a README from GitHub. When `git fetch` shows a main branch there, start `<branch>` from it.
Git stops when the folder and the remote have the same file. Show both versions to the user and ask which one stays. Don't force the switch.

When the main branch has another name, for example `master`, use that name. When `<branch>` exists already, show its commits and ask: go on in it, or use another name. Never reset it.

### What git can't restore

- Ask before each command that deletes work without a commit: `git reset --hard`, `git clean`, `git restore`, `git checkout` of a file, `git stash drop`, `git branch -D`. Name what it deletes.
- When the local main branch has commits that the remote doesn't have, show them and ask: a new branch from the remote doesn't have them.
- Remove your own wrong change with an edit of the file. The file can also hold changes of the user.

### The commit

- Ask for a yes before each commit, each pull request and each merge. The yes to the plan doesn't include them. A request for the pull request and its merge together is the yes for both.
- The yes to a commit includes its push, when there is a remote. Say it in the question, with the name of the branch. This is also true for the first commit in the main branch.
- Make one commit for the whole work, after all checks pass.
- Show the files before the commit. Leave out `node_modules`, the build and each file with a secret, such as `.env`: the commit goes to the remote at once.
- Write the message in English, or in the [language](#the-language) that the user selected, as one command of a maximum of 72 characters. The skill names it.
- Ask the user to set the name and the email when git doesn't have them. Don't set them yourself.

### After the commit

| Where the commit is           | What to do                                                                                                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In the main branch, a remote  | Push the main branch at once: without it, a pull request has nothing to compare with                                                                                                     |
| In the main branch, no remote | Say that a push and a pull request need a remote. Go on with [A project without a remote](#a-project-without-a-remote)                                                                   |
| In another branch, a remote   | Push the branch, then go on by `.claude/workflow.md` of the project                                                                                                                      |
| In another branch, no remote  | Offer to merge it into the local main branch                                                                                                                                             |

- Never use a force push, and don't change commits that exist.
- Don't create the repository on GitHub. Tell the user how, when they ask.

End with one sentence about the next task: how it starts by `workflow.md` of the project.

### A project without a remote

The standard text of `workflow.md` starts each branch from the remote and merges it only through a pull request. Without a remote, nobody can follow that. Show this in the plan, and change `workflow.md` before the commit:

- `Branches`: start a branch from the local main branch.
- `Commit and push`: no push.
- `Review`: compare the branch with the local main branch.
- `Pull request` and `CI`: remove them. The group `Checks` runs before the merge instead.
- `Merge`: merge the branch into the local main branch after the permission of the user.

Write into `gaps.md` that the project has no remote, and that these sections change when it gets one.

# frontend-rulekeeper

Helps Claude remember how your web project works: it writes down the decisions and the rules, keeps them in order, and checks the code against them.

A new session of Claude doesn't know why the code is the way it is, which parts depend on each other, or which problems are already known. This plugin gives each of these facts a place in the repository. Claude loads the rules of a feature only when it works on the files of that feature, and a review shows where the code and the rules disagree.

It works with any web stack.

## Install

Run these commands in Claude Code:

```
/plugin marketplace add alexssh/frontend-rulekeeper
/plugin install frontend-rulekeeper@frontend-rulekeeper
```

Then start a new session.

### Requirements

- Claude Code on macOS, Linux or Windows.
- [Node](https://nodejs.org) 18 or later, for the scripts and the hooks.
- [git](https://git-scm.com). On Windows, install Git for Windows: it has Git Bash, and the `ask` rules of the template cover the commands that run in it.
- [GitHub CLI](https://cli.github.com) (`gh`), only when Claude opens pull requests and waits for CI.

## Start

- A new project: open an empty folder in Claude Code and run `/frontend-rulekeeper:project-setup`.
- A project that exists: open its folder and run `/frontend-rulekeeper:project-migrate`.

Both skills show a plan first and change nothing before your yes.

## Examples

You can also ask in your own words, in any language:

- "Set up a new site with Vite and TypeScript in this folder."
- "Add the documents for Claude to this project, and keep my rules."
- "Remove a cart after 30 days." Claude writes the code and the rule of the cart in one change.
- "Write the rules of the checkout."
- "Review this branch against the rules of the project."
- "Find contradictions and old facts in our rules."
- "Open a pull request and merge it when CI passes."

## Skills

- `/frontend-rulekeeper:project-setup`: creates a new project in an empty folder. It asks what you need, runs the scaffold of your stack, adds the checks, and writes the documents in `.claude`. It uses a tool for the documents or the versions when you name one, or proposes one and waits for your yes.
- `/frontend-rulekeeper:project-migrate`: adds the same documents to a project that exists. It keeps your rules, settings, skills and docs, and changes no code. It can save the plan to `.project-migration.md` for another session or model. It deletes nothing: at the end you delete the backup by hand.
- `/frontend-rulekeeper:project-write-rules`: writes the rules of a feature or of the project, the exceptions and the open points. Claude also uses it during the work on a feature, so that the rules change together with the code. It works in any web repository.
- `/frontend-rulekeeper:project-review`: reviews a change or the project against its own rules, with the commands that the project names. It changes no file.
- `/frontend-rulekeeper:project-update-shared`: brings the new version of the shared rules from the plugin into `.claude/shared`. It keeps your changes, brings the changes of the plugin, and asks about each file where both differ, and about each file that the plugin added or removed. A shared file that became a file of your project moves there with your changes.
- `/frontend-rulekeeper:project-audit-rules`: audits the rules themselves: contradictions, duplicates, false facts, rules that no file uses or that the code ignores, and rules that load in each session without a need. It changes no file.
- `/frontend-rulekeeper:project-version`: sets the next version in `package.json`, the lockfile and `CHANGELOG.md`, or prints the changes of a version for a pull request. It doesn't commit, tag or publish.
- `/frontend-rulekeeper:project-wait-ci`: waits for the checks of a pull request on GitHub, 30 minutes at most. Claude uses it itself after it opens a pull request. It changes nothing.

## What the plugin changes

The skills change files only after you agree to a plan or to a change. One case differs: during the work on a feature, Claude also writes into the rule files of `.claude/rules`, and shows you these lines before the commit.

- **Documents**: `CLAUDE.md` and the folder `.claude` with the workflow, the rules, the glossary and the open points. The migration makes a backup first.
- **Permissions**: `.claude/settings.json` gets `ask` rules, so that Claude Code asks before the usual forms of a command that deletes work, a force push, a push to the main branch, a merge, a rebase or a publish. The rules compare the text of a command in Bash, so they can miss a rare form, and they don't cover PowerShell. They are a help, not a lock: protect the main branch on the server too. The plugin never adds an `allow` rule and removes none of your settings.
- **The project**: a new project gets its scaffold, dependencies and scripts. A migration changes no code. It adds a tool, a script or a CI workflow only when you want it.
- **Workflow**: `.claude/workflow.md` says how your project works: the branches, what Claude can do without a question, the review, the pull request, CI, the merge and the release. The skills ask you about it, and the file belongs to the project: no update of the plugin changes it.
- **Code and JSDoc**: `.claude/rules/code-style.md` and `.claude/rules/documentation.md` say how to write the code and its JSDoc. The plugin brings a standard text, and the files belong to the project too.
- **Git**: when `workflow.md` doesn't say something else, Claude asks before a commit, a push, a pull request, a merge and a publish. The standard text of the file works in a branch for each change. There the yes to a commit includes its push, and the yes to a pull request includes a maximum of three fixes for a failed CI. A merge needs its own yes, or a request for both together.

## What runs on your computer

- **Scripts**: the skills run the files of the folder `scripts` with Node. They work only with the files of the project and with git.
- **Agent** `rule-reviewer`: `project-review` starts one for each group of rules, ten at most, when two or more rule files apply or when the same session wrote the changes. It can only read files.
- **Hook before a commit**: acts only on `git commit`, and checks the rule files of the project. It stops a commit that leaves a broken rule, one time for each problem and three times at most in a session. It asks you about a new file that usually has secrets, such as `.env`. It also reminds Claude of new code that no rule file names. It keeps a small file in the temporary folder of the system, so that it doesn't repeat itself.
- **Hook before a shell command**: names the rule files that apply to the files of the command, one time for each rule file in a session. Claude Code loads these rules itself only for its file tools and for a simple `cat`. The hook never stops a command. It keeps a small file in the temporary folder too.
- **Hook before a push**: acts only on `git push`, and asks you before a push to the main branch, a force push and a push that deletes a branch. It knows the active branch, so it sees also a `git push` without arguments.
- **Hook at the start of a session**: tells Claude when the plugin has newer shared rules than the project, or older ones. After Claude shortens a long session, it lets the other hook name the rules again.

The hooks do nothing in a project without `.claude/shared/template.json`, the file that `project-setup` and `project-migrate` create. Without Node they don't run, and Claude Code shows an error of the hook.

## Data

The plugin collects no data and sends none: it has no server and no telemetry. Only the script of `project-wait-ci` uses the network: it asks GitHub for the checks with your `gh`. Claude Code itself sends your conversation and the files that it reads to Claude, as without the plugin. git, `gh` and your package manager use the network when Claude runs them for you.

## Common problems

- **The skills don't appear**: start a new session, and look at `/plugin` for an error.
- **A skill says that Node is missing**: install Node 18 or later, and open Claude Code again from a new terminal.
- **The hook stops a commit**: it names the broken rule. Ask Claude to fix it, or to run the same commit again when you want it as it is.
- **A skill says that the plugin is older than the project**: another person updated the shared rules with a newer plugin. Update the plugin in `/plugin`, then start a new session.
- **The review doesn't see a rule**: the `paths` of the rule file don't match the files. Run `/frontend-rulekeeper:project-audit-rules`.
- **A rule file is too long**: `rules-check` warns above 300 lines. Ask Claude to split it with `/frontend-rulekeeper:project-write-rules`.
- **Claude can't open a pull request**: run `gh auth login` in a terminal.
- **The shared rules are behind the plugin**: run `/frontend-rulekeeper:project-update-shared`. It asks about each place that you changed too.

## Support

Write a question or a problem in [the issues on GitHub](https://github.com/alexssh/frontend-rulekeeper/issues).

## Author

[Alex Sushkov](https://github.com/alexssh). The license is [MIT](LICENSE.md).

# Changelog

### Unpublished

- Fixed:
  - `knowledge.md`: Claude reads `documents.md` also before a change of `workflow.md`. `CLAUDE.md` and `documents.md` said it already, and this rule did not name the file

### 2.0.0

- Changed:
  - The plugin no longer decides how a project works. The workflow is now one file of the project, `.claude/workflow.md`: the branches, the permissions, the commit, the review, the pull request, CI, the merge and the release. The template brings a standard text, and each project changes it. No update of the plugin touches the file. Before, each project with another way had to write exceptions from the shared rules
  - The standard text has no step for a git tag. A project that needs one writes it into its `workflow.md`
  - `code-style.md` and `documentation.md` moved from `.claude/shared` to `.claude/rules`, and belong to the project. The template brings the standard text, and the project changes the rule itself. Before, most projects needed exceptions from them. Claude loads both files without an import, and asks before it changes them
  - `language.md` no longer decides the language of the commits and the pull requests. The standard text of `workflow.md` says English. When an exception of the project gives them another language, write this language into `workflow.md`
  - `knowledge.md` no longer says when the user accepts the rules. `workflow.md` says it
  - `documents.md`: the sections of `workflow.md` are a proposal, and the project decides its form
  - `project-update-shared`: moves a shared file into the project when the changelog says so, together with its exceptions, before it deletes the old file
  - `work-with-user.md`: the new section `Permissions`. It says what a permission is, and keeps the questions before a command that deletes work and the rules about secrets. When `workflow.md` has no answer, Claude asks and proposes to write the answer there
  - `knowledge.md` and `documents.md`: the place and the form of `workflow.md`
  - `CLAUDE.md` of the template: the sections `CI` and `Before a pull request` moved to `workflow.md`. The commands stay
  - `project-setup` and `project-migrate`: they ask about the workflow and write the answers into the file. `project-migrate` proposes the way that the project already has
- Removed:
  - `workflow.md`, `pull-request.md` and `release.md` from `.claude/shared`. **Caution: move the rules first.** The project has no workflow when you only delete these files. Before the deletion, copy `templates/claude/workflow.md` of the plugin to `.claude/workflow.md`. Then move into it the changes of the project in the three files, their exceptions from `exceptions.md`, and the sections `CI`, `Before a pull request` and the steps of `Release` from `CLAUDE.md`. Import it in `CLAUDE.md` with `@workflow.md`
  - `code-style.md` and `documentation.md` from `.claude/shared`. **Caution: move them too.** Move the two files of the project to `.claude/rules`, put their exceptions into them, and correct the links. Remove their imports from `CLAUDE.md`, and add their lines to `rules/index.md`

### 1.2.0

- Changed:
  - `work-with-user.md`: the new section `Choices`. Claude writes the consequences of each option and of each important decision in a plan, not only the reason and the recommendation. The user then sees what an option costs and what is hard to undo before the yes. Small details and questions about a permission stay short
  - `pull-request.md`: the solutions for a failed CI and for a conflict have their consequences
  - `project-setup` and `project-migrate`: the questions explain the consequences of the answers, and the plan has the line `Decisions`
  - `project-review` and `project-audit-rules`: each of two or more proposed changes has its consequences, and so has each answer to a question. The report also recommends one of them with the reason, and the user selects. It recommends none when the files do not show if the rule or the code is wrong
  - `project-update-shared` and `project-write-rules`: the questions about a conflict, a skipped file, an exception and a removed rule say what follows from the answer

### 1.1.0

- Added:
  - A hook before a shell command names the rule files that apply to its files. Claude Code loads a rule with `paths` only for its file tools and a simple `cat`, so a change with `sed` or a script missed the rules
  - `documents.md`: how to write `CLAUDE.md` and a rule file, how to split a rule file, and how to link the parts. Claude reads it only before such a change
  - `rules-check` warns about a rule file or another document in `.claude` above 300 lines
  - `rules-check` warns about an import from outside the repository, for example a package that a workspace links into `node_modules`. Claude skips it without an approval, and the check counted it as loaded
- Changed:
  - `CLAUDE.md` of the template: the imports of the shared rules have no description, because Claude loads their text anyway. The linked files say when to read them
  - `knowledge.md`: the sections about `CLAUDE.md` and a rule file moved to `documents.md`. A rule has two or three sentences and does not describe the code
  - `language.md` and `code-style.md`: shorter, with the same limits. Rules that say the same are joined
  - The agent `rule-reviewer` starts without the main document of the project, and reads only the documents of its task. It needs Claude Code 2.1.271 or later, and an older version loads the document as before
  - `knowledge.md`: the link `Start` and the `Connections` of a rule file are optional. A library of components often has no file that explains the rest, so a review reported a missing link that has no good target. The skill `project-write-rules` already let you leave them out

### 1.0.1

- Changed:
  - `rules-check.mjs` finds the wrong links in each Markdown file of the project, for example in the README and in `docs`. Before, it read only the documents for Claude, so a link in a page for people broke with no error. The hook before a commit names such a link only when the commit changes the page or deletes its target

### 1.0.0

- Added:
  - The Claude plugin `frontend-rulekeeper` with the skills `project-autid-rules`, `project-migrate`, `project-review`, `project-setup`, `project-update-shared`,  `project-version`, `project-wait-ci`, `project-write-rules`
  - A hook before `git commit`: it stops a commit that breaks a rule file, one time for the same problems, and reminds of new code that no rule file names. It works only in a project with the template. It also asks about a new file that usually has secrets
  - A hook before `git push`: it asks before a push to the main branch, a force push and a push that deletes a branch, also when the command does not name the branch
  - A hook at the start of a session: it tells Claude when the shared rules of the project are behind the plugin

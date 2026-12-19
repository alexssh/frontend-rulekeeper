# Changelog

### 1.0.1

- Changed:
  - `rules-check.mjs` finds the wrong links in each Markdown file of the project, for example in the README and in `docs`. Before, it read only the documents for Claude, so a link in a page for people broke with no error. The hook before a commit names such a link only when the commit changes the page or deletes its target

### 1.0.0

- Added:
  - The Claude plugin `frontend-rulekeeper` with the skills `project-autid-rules`, `project-migrate`, `project-review`, `project-setup`, `project-update-shared`,  `project-version`, `project-wait-ci`, `project-write-rules`
  - A hook before `git commit`: it stops a commit that breaks a rule file, one time for the same problems, and reminds of new code that no rule file names. It works only in a project with the template. It also asks about a new file that usually has secrets
  - A hook before `git push`: it asks before a push to the main branch, a force push and a push that deletes a branch, also when the command does not name the branch
  - A hook at the start of a session: it tells Claude when the shared rules of the project are behind the plugin

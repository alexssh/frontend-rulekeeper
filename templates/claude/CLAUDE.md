# {{name}}

TODO: Write in two or three sentences what the project is, who uses it and what it is built with.

## Structure

TODO: Write only what the names of the folders do not say: the layers, what can import what, where a new file goes.

## Commands

### Development

Commands that do not stop. Start one only when the task needs it.

TODO: Add the commands of this group, for example `npm run dev`. Remove the group when there are none.

### Checks

Run them after each change. They change no file.

TODO: Add the commands of this group, for example `npm run typecheck`, `npm run test`. Remove the group when there are none.

### Fixes

They write the source files. Run one on the files of the task when a check fails.

TODO: Add the commands of this group, for example `npm run format`, `npm run lint:fix`. Remove the group when there are none.

### Build

TODO: Write the folder that they write, and if it is in git.

TODO: Add the commands of this group, for example `npm run build`. Remove the group when there are none.

### Release

Run them only by the steps of [`release.md`](shared/release.md).

TODO: Add the commands or the steps of a release, for example `npm run version:bump`. Remove the group when the project has no versions.

## CI

TODO: Write what starts CI and what it does. Write "The project has no CI." when it has none.

| When                       | What CI does               |
| -------------------------- | -------------------------- |
| Pull request               | TODO: the checks           |
| Merge into the main branch | TODO: for example a deploy |

## Before a pull request

The agent does these steps after the review and before it opens the pull request.

TODO: Add each step as an item: a skill, a command or a check by hand, for example "Run `npm run test:e2e`". Remove the section when there are none.

## Documents

### Shared rules

The general rules of the work. The section `Shared rules and exceptions` of `knowledge.md` says how to change them.

- @shared/work-with-user.md - how to agree on a plan, how to report and how to work for another agent. It prevents work on a wrong guess.
- @shared/workflow.md - the steps of a change: the branch, the commit and the push. It shows which steps need a permission of the user.
- [Pull request](shared/pull-request.md) - the review, the pull request, CI and the merge. Read it before each of these steps, because Claude does not load it.
- [Release](shared/release.md) - the version, the changelog and the publish. Read it before a step with one of them, because Claude does not load it. TODO: Remove this line, the group `Release` and the file when the project has no versions. Remove only this note when it has them.
- @shared/language.md - the language of the docs and of the JSDoc. It keeps the texts short and equal in style.
- @shared/code-style.md - how to write code that a person understands on the first read. It sets clear code before short code.
- @shared/documentation.md - what gets a JSDoc and how to write it. The reader then gets the fact at the point of use.
- @shared/knowledge.md - where each fact goes. It prevents two copies that disagree.

### Project rules

- [Rules](rules/index.md) - the features and the areas of the project, one file for each. Read the file of a feature before work on it or a review of it. Claude loads this list without an import.
- [Exceptions](rules/exceptions.md) - the cases where a rule does not apply. An exception is stronger than each other rule.
- [Gaps](rules/gaps.md) - what is wrong, not measured or not built. Read it when you plan work, because Claude does not load it.

### More documents

- @references/glossary.md - the words of the project. They keep one word for one concept in the code and in the texts.

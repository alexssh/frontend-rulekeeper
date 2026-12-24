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

Run them only by the section `Release` of [`workflow.md`](workflow.md).

TODO: Add the commands or the steps of a release, for example `npm run version:bump`. Remove the group when the project has no versions.

## Documents

### Workflow

How a change goes from the branch to the release. The file belongs to the project.

- @workflow.md

### Shared rules

The general rules of the work. The section `Shared rules and exceptions` of `knowledge.md` says how to change them.

- @shared/work-with-user.md
- @shared/language.md
- @shared/knowledge.md

Claude does not load this file. Read it at its moment:

- [Documents](shared/documents.md): before you change this file or `workflow.md`, or create, split or shorten a rule file.

### Project rules

- [Rules](rules/index.md) - the features and the areas of the project, one file for each. Read the file of a feature before work on it or a review of it. Claude loads this list without an import.
- [Exceptions](rules/exceptions.md) - the cases where a rule does not apply. An exception is stronger than each other rule.
- [Gaps](rules/gaps.md) - what is wrong, not measured or not built. Read it when you plan work, because Claude does not load it.

### More documents

- @references/glossary.md

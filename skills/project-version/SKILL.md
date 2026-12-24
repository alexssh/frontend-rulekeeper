---
name: project-version
description: 'Sets the next version of a web project in package.json, the lockfile and CHANGELOG.md, or prints the changes of a version for a pull request or a GitHub release. Use it when the user asks to bump or prepare a version, or asks for release notes, and when the rules of a project name this skill. It does not commit, tag or publish.'
---

# Project version

Sets a version, or prints the notes of one. The rules of the project say when a version is necessary, for example the section `Release` of `.claude/workflow.md`. Follow them first: this skill gives only the commands.

The script needs Node and no other package. When `node` is missing, change the same files by hand and say it in the report.

## Which tool

1. Look for a command of the project: the group `Release` of the main document, the scripts of `package.json`, and a tool such as Changesets. When there is one, use it instead of this skill.
2. When one repository has a version for each package, use the script only with `--root <folder of the package>`, and only when the package has its own `CHANGELOG.md`. The script doesn't change the lockfile of the root then: update it with the package manager.
3. When the project has no changelog, ask the user if it needs versions. Don't create the file without a yes.

## Set the version

1. Read the section `Unpublished` of `CHANGELOG.md`. Compare it with the changes since the last version, and add a line for each missing change that a user of the project notices.
2. Propose a step with its reason, when the user has not selected one: `patch` for a fix, `minor` for a new ability, `major` for a change that breaks something for a user. Wait for the answer. A version that is one number, for example `12`, has no step.
3. Set the version. `--dry-run` shows the result and writes nothing:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/version.mjs" bump <patch | minor | major | x.y.z>
```

4. Search for the old version in the other files of the project, for example a config or a constant. Change a place only when it repeats the version of the project.
5. Show `git diff --stat`. The commit, the tag and the publish follow the rules of the project. Without rules, ask before each of them.

When the command fails, it changed nothing. Fix what it names, and don't change the version by hand to get around it. When it fails for the second time, ask the user.

## Print the notes

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/version.mjs" notes
```

It prints the changes of the current version. Add a version, for example `notes 1.2.0`, or `notes unpublished` for the changes that no version has yet.

Use the text in the description of a pull request that releases the version, or in the notes of a GitHub release. Don't publish it yourself without a yes.

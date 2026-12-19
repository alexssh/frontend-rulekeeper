# Release

A push to `main` is a release: projects get the plugin from there. Keep unfinished work in another branch.

## Once for each clone

Turn on the check that runs before each push:

```bash
git config core.hooksPath .githooks
```

## With each change

Describe the change under `### Unpublished` at the top of `CHANGELOG.md`. Add the heading when it isn't there. Write the reason too: `project-update-shared` shows it to the user of a project.

## Release a version

1. Read `### Unpublished`. It names each change since the last version.
2. Check the plugin:

   ```bash
   python3 tools/check.py
   node --test tests/*.test.mjs
   ```

3. Try the changed skills, agents and hooks in a test project: `claude --plugin-dir <this folder>`.
4. Set the version:

   ```bash
   python3 tools/bump.py minor
   ```

   - `patch`: a fix of a text or a script.
   - `minor`: a new skill, a new rule or a new ability.
   - `major`: a skill is renamed or removed, or a project must change something by hand.

5. Look at `git diff`, then commit everything with the message `Version <x.y.z>`.
6. Merge the commit into `main` and push it. The hook stops the push when the version is missing.
7. Update the plugin in Claude Code, and start a new session:

   ```
   /plugin marketplace update frontend-rulekeeper
   ```

8. Run `/frontend-rulekeeper:project-update-shared` in a project that uses the plugin, and look at the result.

In the directory, the new version comes from `main` after the push. See [the directory](#the-directory-of-claude).

When a release is broken, fix it and release the next version. Don't change a version that is out.

## The directory of Claude

The submission needs a paid Claude plan and a GitHub account that is connected to claude.ai and can push to the repository.

### The first submission

1. Try `project-setup`, `project-migrate` and one feature up to the merge in real projects.
2. Push the repository to the address in `plugin.json`. It can stay private during the review, and must be public before the listing goes live.
3. Open [claude.ai/directory/manage](https://claude.ai/directory/manage), then select `Submit new` and `Plugin bundle`.
4. Write the repository, and leave the branch empty: the directory then follows the default branch.
5. Select `Validate`. Fix each finding of the type `Blocks`, push, and validate again.
6. Check the listing. It comes from `plugin.json` and `README.md`.
7. Answer the questions about data: the plugin collects and sends nothing. Give a contact email, and send the form.
8. Select `Publish` when the version passes. Then add the install from the directory to `README.md`.

A reviewer can look at the plugin by hand, because it has hooks and scripts.

### Each next version

- A push to `main` is enough. The directory finds the commit, validates it and scans it. `Check for new commits` starts this at once.
- Raise the version with each release, or people don't get it.
- Look at the tab `Versions` after the push. A version that passes goes live by itself when auto-publish is on. In the other case, select `Publish`.
- The old version stays live while a new one waits or fails.
- Update `README.md` in the same release when the plugin runs, changes or sends something new. The scan compares the plugin with it.

The steps are in the docs of Claude: [submit](https://claude.com/docs/plugins/submit) and [the checklist](https://claude.com/docs/plugins/pre-submission-checklist). Read them before the first submission, because they can change.

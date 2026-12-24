# Workflow

How a change goes from the first edit to a release in this project.
This file belongs to the project. The plugin only gives its first text, so change each rule that does not fit.
What a permission is, and what always needs one, is in [`work-with-user.md`](shared/work-with-user.md).

## Branches

The main branch is `main`. It always holds a clean version that works, and it changes only through a pull request.

- Make each change in its own branch. Do not edit, commit or merge in the local main branch.
- Start a branch from the latest main branch of the remote. Stay in it until the merge of its pull request.
- Name the branch by its change: `feature/cart-expiry`, `fix/cart-total`, `docs/cart`, `chore/update-tools`. Write the name in the plan.
- Put two or more changes in one branch when the user wants one pull request for them. Make a commit for each change.
- Ask the user what to do with old changes that are not in a commit. Propose a commit, to keep them in the branch, or a stash.
- Make the first commit of a repository in the main branch, and push it there. No branch can start before it.

## Permissions

| Action                     | Permission                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------------- |
| Commit                     | Ask each time. The permission includes the push to the branch of the change                  |
| Pull request               | Ask each time. The permission includes the review and the fixes for CI                       |
| Merge                      | Ask each time. "Open a pull request and merge it" is the permission for both                 |
| Conflict with `main`       | Ask before the merge of the main branch into the branch. It includes the commit and the push |
| Push to `main`, force push | Do not do it. Only the first commit of a repository goes to `main`                           |
| Tag, publish               | Do not do it                                                                                 |

## Commit and push

1. Make the change, and write its decisions into the rules, by `Rules during the work` of [`knowledge.md`](shared/knowledge.md).
2. Add a line to `CHANGELOG.md` by [Release](#release), when the project has versions.
3. Run the group `Checks` of `CLAUDE.md`.
4. Tell the user what to check by hand, and show each new or changed rule. Repeat the steps until the user accepts the change.
5. Ask for the permission, then commit and push at once.
6. Ask: "Continue with changes, open a pull request, or open it and merge it when CI passes?" Skip the question during the steps of a pull request, and when the user asked only for a push.

- Write the message in English, as one command of a maximum of 72 characters: `Remove a cart after 30 days`. Write the reason in the body, when the change does not show it.
- Set the branch of the remote at the first push: `git push -u <remote> <branch>`.
- Keep the commit on this computer when the user asks for a commit without a push.
- Stop when the remote has commits that the local branch does not have. Show them and ask what to do.

## Review

The branch gets one review, before its pull request. The review then sees how the commits work together. Do not start it after a commit, after a fix for CI, or after a merge of the main branch into the branch.

1. Ask the user what to do with each change that is not in a commit.
2. Start the skill `frontend-rulekeeper:project-review` in this session, with the task below. Without the skill, give the task to a subagent, because it does not have the opinion of the author.
3. Do the steps of [Before a pull request](#before-a-pull-request).
4. Show each problem, and each candidate that you rejected with the reason. Go on to the pull request only when there is no problem.
5. Wait until the user selects the problems to fix. Fix them, and add each other real problem to `.claude/rules/gaps.md`.
6. Commit the fixes and the gaps together. Then ask: "Continue with changes, review the fixes, or go on to the pull request?"

- Go on only after an explicit yes to the last question. A permission for the whole task is not this yes.
- Keep the permission for the merge when the user gave it before the review. Say in the question that the merge follows.
- Review only the commits of the fixes when the user selects the review.

```md
Automatic review of the code and the docs against the rules of the project. Change no file.
Scope: the branch `<branch>` against `origin/<main branch>`.
```

### Before a pull request

More steps of the project, one time for each pull request. Do them without a question.

- The project has no more steps.

Run only the failed step again after a fix.

## Pull request

1. Set the version by [Release](#release), when the project has versions.
2. Name each failed check and each open problem.
3. Show the title and the description. List all changes of the branch, the checks that passed and the points to check by hand.
4. Say if you ask before the merge, or if the merge follows when CI passes. Name what the merge starts, for example a deploy.
5. Open the pull request, then wait for [CI](#ci).

- Write the title and the description in English. Write the title in the form of a message of a commit.
- Ask again before you open it when the user does not know about a failed check or an open problem.
- Ask again also when the branch has a new commit after the review and the last yes. The commit of a version does not count.

## CI

TODO: Write what starts CI and what it does. Write "The project has no CI. The group `Checks` on the last commit replaces it." and remove the table and the rules when it has none.

| When                       | What CI does               |
| -------------------------- | -------------------------- |
| Pull request               | TODO: the checks           |
| Merge into the main branch | TODO: for example a deploy |

- Wait for the result of the last commit yourself, with the skill `frontend-rulekeeper:project-wait-ci`. Without it, look each two minutes, 15 times at most.
- Tell the user when CI has no checks after five minutes or no result after 30 minutes, and stop.
- When CI fails, read the log and find the cause first.
- Fix a cause in the change yourself, with a maximum of three attempts for one pull request. These commits need no permission.
- Run the failed check on this computer before the commit of a fix. Then push and wait again.
- Do not change CI, and do not remove, skip or weaken a test to make it pass. Stop when a fix needs this, or when it changes what the user agreed to.
- Do not make an attempt when the cause is in CI, for example a missing secret.
- When you stop, show the failed check, its reason and each attempt. Propose the solutions by `Choices` of [`work-with-user.md`](shared/work-with-user.md), and wait.

## Merge

When: CI passes on the last commit, the pull request has no conflict, and the server permits the merge.

1. Ask for the permission, when the user did not give it with the pull request. Say that CI passed and what the merge starts.
2. Merge the pull request on the server. Do not turn on its automatic merge.
3. Switch to the local main branch and get its latest commits.
4. Wait for CI of the main branch, when it starts there. Tell the user at once when it fails, and propose a fix in a new branch.
5. Report what is in the main branch, each fix for CI, and what the merge started. Ask before you delete the branch.

- Leave the pull request open when the user wants it, or when a person must approve it. Do not go around a rule of the server.
- Leave it open also when a person asks for a change, and tell the user.
- For a conflict, show each place, propose a solution and say what each side loses. After the permission, merge the main branch of the remote into the branch, run the checks, commit and push.
- Do not remove the work of another person to solve a conflict. Show both versions, and let the user select.
- Stop when the same pull request has a conflict for the third time.

## Release

TODO: Remove this section, the step 2 of `Commit and push` and the step 1 of `Pull request` when the project has no versions. Remove only this note when it has them.

**The changelog.** `CHANGELOG.md` says what changed for a person who uses the project.

- Add a line under `### Unpublished` in the same change, only when a user of the project notices the change. Create the section above the last version when it does not exist.
- Use the section `## [Unreleased]` instead when the file has this form.
- Write what the user gets, not how the code changed. The limits of [`language.md`](shared/language.md) do not apply to it.

**The version.** Its commit is the last one before the pull request, so that CI checks the release before the merge.

1. Ask if the pull request is a release. Propose a patch, minor or major version with the reason.
2. Set the version with the command of the group `Release` of `CLAUDE.md`, or with the skill `frontend-rulekeeper:project-version`.
3. Run `release:check`, when the project has it.
4. Commit the version and the changelog. Put the changes of the version into the description of the pull request, and do not start a new review.

- Leave the changes under `### Unpublished` when the pull request is not a release. Skip the other steps.
- Keep the version when the open pull request gets a fix. Add the fix to the changelog of the same version.
- Ask again when the main branch already has this version or a higher one.

**The publish.** The user or CI publishes, not the agent.

- Say before the pull request which version its merge releases.

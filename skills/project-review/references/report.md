# Report

When the project has its own rules for a report, for example in a document about the work with the user or in the rules of the review, follow them. This file has the parts of a review.

## Types of problems

| Type          | Meaning                                                                   |
| ------------- | ------------------------------------------------------------------------- |
| violation     | The code or a text breaks a rule                                          |
| contradiction | Two rules, or a rule and a text, disagree                                 |
| duplicate     | One fact is in two places                                                 |
| false fact    | A text says a false thing: about the code, a lost file or a fixed problem |
| foreign text  | A text describes another package or another project                       |
| missing rule  | The code makes one decision many times, and no rule names it              |
| package       | A rule or a JSDoc of a package is wrong. The fix belongs to the package   |

## Severity

- `high`: a user of the product gets a wrong result, or a check fails.
- `medium`: the code breaks a rule, and a user of the product does not notice it. Or a reader gets a wrong rule or a wrong fact.
- `low`: only the form is wrong, two places have the same fact, or no rule names a decision.

## One problem for one cause

- Write one problem when one change of the code breaks two or more rules or texts. Name all the rules and places in it.
- Write two problems when the user can fix one of them without the other.

## Proposed changes

- Write one change without a letter. Give a letter to each change when there are two or more, and recommend one with the reason. The user selects: do not make a change because you recommend it.
- Write the consequences of each change with a letter: what it gives, what it costs or leaves open, and what else must change. The user selects by them, so write them for this project. For one change without a letter, write them only when it does more than fix the problem.
- Recommend none when the files do not show if the rule or the code is wrong, or which of two rules is right. Write `Recommended: none`, and what the user must decide first.
- Propose the skill `frontend-rulekeeper:project-write-rules` for a change of a rule.
- Propose a change of the rule when it is wrong for the whole project.
- Propose an exception when the rule stays and one case differs. Name the file of the project for exceptions, when it has one.
- Propose a line in the list of the known problems for a problem that the user does not want to fix now, when the project has such a list.

## Format

Write only this line when there are no problems, no questions and no rejected candidates, each check passes and `Not verified` is empty:

```md
**No problems in <scope>.** Checks pass: <commands>. Rules read: <N> files.
```

In each other case write the full report. Sort the problems by severity.

```md
**<N> problems in <scope>: <H> high, <M> medium, <L> low.**

| Check | Result |
| ----- | ------ |

Mode: <one model | agents: <groups>>

**#1 <type> / <severity>**

- Place: `file:line`
- Rule: <rule> (`file:line`)
- Finding: <what is wrong>
- Proposed change: <change>. Why: <reason>

**#2 <type> / <severity>**

- Place: `file:line`
- Rule: <rule> (`file:line`)
- Finding: <what is wrong>
- Proposed changes:
  - **A:** <change>. Why: <reason>. Consequences: <what follows from it>
  - **B:** <change>. Why: <reason>. Consequences: <what follows from it>
  - Recommended: <the letter and the reason, or "none" and what the user must decide first>

**Questions**

- <a question with the possible answers and the consequences of each, or "none">

**Rejected candidates** (only in the mode `agents`)

- `file:line`: <rule>. <reason>

**Rules read**

- <file>

**Not verified**

- <a check that did not run, a rule or a file that you did not read, or "nothing">
```

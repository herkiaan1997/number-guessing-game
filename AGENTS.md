# Agent instructions

Follow this workflow after the owner has created and uploaded the GitHub repository. The initial local setup is a one-time bootstrap exception. Keep the project history accurate and never create retrospective Issues for completed work.

## Find or define the Issue

- Before starting any feature, bug fix, or other development task, search **open and closed** GitHub Issues using relevant keywords, synonyms, and descriptions. Read likely matches beyond their titles.
- Reuse a matching Issue and add relevant information only when necessary. Discuss reopening a closed match with the owner before proceeding. If the repository is unavailable, the search fails, or the match is uncertain, stop and ask the owner.
- Every development task requires an actual GitHub Issue before implementation. Define the scope and describe the task. Include specific, measurable, testable acceptance criteria as a Markdown checklist. Reference the Issue number in the working branch and the final integration commit. Check off acceptance criteria only when you have evidence.
- Use this exact English title pattern for features and user stories.

  > `As a <role>, I want <goal>, so that <benefit>.`

  Example title

  > As a player, I want to see my personal best before a round, so that I know which score to beat.

- Use a concise, symptom-based English title for bugs. Include a description, reproduction steps, expected and actual results, the relevant Windows, CMD, and Bun environment, useful error output, and testable acceptance criteria. Keep credentials, private scores, and unnecessary personal information out of public reports.

## Develop and test

- Start from an up-to-date `main` with a clean working tree. Preserve existing changes and stop to resolve any conflict with the owner.
- Create a dedicated branch for the Issue, such as `feature/12-show-personal-best` or `fix/13-invalid-input`. Implement the task on that branch. Keep changes focused, preserve unrelated behavior, and use readable code and descriptive names.
- Make appropriate local commits on the working branch. Preserve published history and never force-push. A pull request is required only when the owner or repository rules require one. Respect branch protection and review rules.
- Test each acceptance criterion and relevant existing behavior with isolated score data. Report what passed, failed, or remains untested. Give the owner clear instructions to open the project in Windows CMD, run `bun mang.js`, and exercise the affected behavior.
- Present the changes and wait for explicit owner approval before integrating into `main`. Silence does not count as approval.

## Integrate, publish, and close

1. After explicit owner approval, check the working tree, current branch, and remote. Synchronize `main` safely. Stop on conflicts or unexpected changes.
2. Squash-merge the approved Issue branch into `main`. Create exactly one local integration commit for the Issue and reference its number in the message. Multiple local working-branch commits become that single commit.
3. Give the owner the exact push command, `git push origin main`, and wait for confirmation. The owner performs the push manually. An agent may push in the future only with explicit owner authorization.
4. Verify that the integration commit is on the remote before closing the Issue. Close it with a comment naming the actual integration commit and test results. Keep the Issue open if the commit is local or the push failed.
5. After verifying that the approved changes are integrated and pushed, delete the completed working branch locally and remotely if it exists there. A squash merge leaves different ancestry, so verify integration and publication before considering forced local deletion. Never delete `main` or unrelated branches.

For illustration, the future local integration commands are:

```bash
git switch main
git pull --ff-only origin main
git merge --squash <work-branch>
git commit -m "<summary> (#<issue-number>)"
```

If any step fails or its outcome is uncertain, stop, tell the owner what happened, and ask how to proceed. Report only verified results.

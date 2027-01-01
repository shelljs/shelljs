# Repository Guidelines for AI Agents and Contributors

Before opening a pull request, read and follow every rule below as well as
`CONTRIBUTING.md`.

## Pull Request Requirements

1. **Allow edits from maintainers (required):**
   - PRs from forks MUST keep **"Allow edits from maintainers"** enabled.
   - If using `gh pr create`, never pass `--no-maintainer-edit`.
   - Do not open PRs from GitHub organization forks where maintainer edits
     cannot be enabled.
2. **Human review before submission (required):**
   - Any AI-generated or AI-assisted code must be manually reviewed, line by
     line, by the human contributor running the tool before a PR is opened.
   - Do not open unreviewed, automated, or "drive-by" AI PRs. The human author
     must understand every change and be able to respond to review feedback.
3. **Bash / POSIX compatibility changes require an issue first:**
   - Do NOT open a PR for a bash or POSIX compatibility change/bug fix without
     first filing a GitHub issue (or linking to an existing open issue) so
     maintainers can confirm whether the behavior should be matched before code
     is written.
   - Reference the issue (e.g., `Fixes #1234` or `Related to #1234`) in the PR
     description.

## Coding & Testing Rules

- **No loops in unit tests:** Unit tests in `test/*.js` must NOT contain loops
  (`for`, `for...of`, `for...in`, `while`, `do...while`, or `.forEach()` test
  generation). Write explicit, flat `test(...)` blocks so test failures point
  directly to the exact failing case.
- **Docs:** Make documentation edits in `src/*.js` docstrings, not in
  `README.md`. Regenerate docs with `npm run gendocs`.
- **Verification:** Run `npm test` (which also runs `npm run lint` via
  `posttest`) and `npm run check-node-support` before opening a PR.

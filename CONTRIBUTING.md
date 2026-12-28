# Contributing

## Filing a bug report

We love to receive bug reports (we're always trying to make ShellJS more
stable). If you've found a bug, please follow these steps:

 - Please try to cut down on duplicates. Please search for issues which have
   already been reported (remember to search closed issues).
 - Please see the [bug report template](.github/ISSUE_TEMPLATE/bug_report.md)
   for more information.

## Pull requests

PRs are welcome! However, we ask that you follow a few guidelines:

 - You must **allow edits from maintainers.** If you are creating a PR manually,
   then this setting is enabled by default (please leave it enabled). If you are
   creating a CL from an agent or from the commandline, then please **do not**
   use `--no-maintainer-edit`.
 - **Human review for AI-assisted changes:** If you use AI tools (such as Claude
   Code, Copilot, etc.), you must manually review and test every change before
   opening a PR.
 - If you discover bash (POSIX) compatibility issues, please file a GitHub issue
   first at https://github.com/shelljs/shelljs/issues/new/choose (if the issue
   was previously reported, then you don't need to file a duplicate issue).
 - **Unit tests:** Please add tests for bug fixes and new features. When you're
   writing unit tests, please don't use for-loops or other kinds of loops as a
   way of parameterizing the tests. Please try to write thoughtful, focused test
   cases for the edge cases that really matter.
 - Make sure your code passes `npm test`. If you can't figure out why something
   doesn't work, feel free to ask for help.
 - Make sure you conform to our style guidelines. You can run `npm run lint` to
   check style, and `npm run lint -- --fix` to automatically fix some issues.
 - Make documentation changes *within the source files*, not in the README.
   Update the README with `npm run gendocs`.
 - Please keep your PR up to date (either via rebase or by pressing the "update
   branch" button on Github).

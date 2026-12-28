Before making changes or opening a pull request, read `AGENTS.md` and
`CONTRIBUTING.md` in full and follow all requirements—especially:

- Keep **"Allow edits from maintainers"** enabled on fork PRs.
- AI-assisted changes must be **manually reviewed** by the human contributor
  before opening a PR.
- Bash/POSIX compatibility changes require filing or linking an existing
  **GitHub Issue** first.
- **No loops** (`for`, `while`, `do`, `for...of`, `for...in`, `.forEach`) in
  unit tests under `test/`.
- Edit docs in `src/*.js` and run `npm run gendocs`, then verify with `npm test`
  and `npm run lint`.

This is a React/Material UI project in modern TypeScript.

After you have made changes, run `yarn lint` to check for linting/typing errors, and `yarn test:coverage` to run the unit tests.

Most source code lives under src/. Files are named .tsx if they are to do with View, otherwise .ts if they are more
to do with Controllers or Models.

Unit tests live under spec/ and can be run with `yarn test:coverage`. When writing tests, try to use minimal mocking
(rather depend on the library code), although spying on functions to ensure they were called correctly is perfectly
fine. In particular don't mock persistentStorage but rather just run .clear() between tests. Don't test basic constants
or functionality but rather focus on running the code in a realistic way and especially checking edge cases. If you
find something that seems to be incorrect, note it as such but don't attempt to fix it. If tests you write fail, don't
just try removing them but think hard and to understand why they fail and try to fix them correctly.

Whenever you identify and fix a problem (a bug, crash, edge case, regression or any incorrect behaviour), you MUST add
an appropriate regression test for it. The test should reproduce the problem and fail before the fix, then pass with the
fix in place. Add it alongside the existing unit tests under spec/ (or the Playwright tests under tests/ for
browser-only behaviour such as workers) unless there is a clear reason it cannot be tested there, and keep the test
focused on the failure scenario. Do not consider a bug fixed until it has a regression test covering it.

Playwright browser tests live under tests/ and can be run with `yarn test:browser`. Don't tend to run Playwright tests -
unit tests are much better and quicker. Only run Playwright when you have changed something related to the SQLite
database or other browser-only functionality specifically covered by those tests.

Once you have completed any changes, run `yarn build:test:chrome` as well to try a full build which may catch
additional errors or issues.

You can test the app using the browse or playwright mcps if available - ask the user if not. Initially you will likely
need to set up the database by choosing a language and choosing some song languages to download - try English and
Turkish.

Add any significant functionality improvements etc at the top of the CHANGELOG file as part of your work

## TypeScript Conversion Rules

### General Principles
- Do NOT use inline/dynamic imports like `import('...').Type` - always use proper imports at the top of the file. This
  may occasionally be required in the test suite but certainly not in the main code unless clearly documented.
- Do NOT use ugly workarounds like `{...{} as any}` or spreading empty objects with type assertions
- When refactoring files retain all existing comments unless they are no longer relevant to the new code

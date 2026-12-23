# Build tooling analysis

**Purpose.** Judge what turns the source into something checked and shipped: whether the
checks can fail, whether the same thing is configured once, and whether a newcomer and the
build server do the same.

**Applies to.** Configuration files (compiler, bundler, linter, formatter, test runner,
continuous integration, containers) and the scripts in the manifests.

## Method

1. List the scripts of every manifest and the steps of every pipeline, and what each really
   runs. Follow a script that calls another.
2. Can each check fail? Look for a result that is thrown away (`|| true`, a step allowed to
   fail, a pipe that hides the exit code, a warning level nobody sees), a check over an
   empty or wrong set of files, a test command that finds no tests and passes.
3. Compare the pipeline with the scripts a developer runs: a check that only one of them
   has, the same command with other settings, another version of the runtime.
4. Look for one setting in several places (compiler options, lint rules, versions, lists of
   packages), and packages whose configuration departs from the shared one without a reason.
5. Look for configuration nothing reads: a file of a tool that is not used, an option that
   repeats the default, an ignore entry for a path that does not exist.
6. Order and repetition: steps that wait for each other without need, the same build made
   several times, caches keyed on something that does not change with the input.

## Evidence standard

A finding cites the file and line and says what passes that should not, or what differs
between the two places. For an unread file, name the searches for its tool.

## False positives to expect

A tool that only one package needs is configured in that package only. A step that is
allowed to fail with a comment that says why and until when. A clean-up command whose
failure means there was nothing to clean. A file a tool finds by its name although nothing
mentions it. Differences the platform forces.

## Output

Findings of type `refactoring` with method `build-tooling-analysis`. A pipeline that can leak
a secret or run a stranger's code is `report-only` with a severity.

## Limits

Nothing is built or run. Settings kept on the build server (secrets, required checks,
runner images) are out of sight; say when a conclusion depends on them.

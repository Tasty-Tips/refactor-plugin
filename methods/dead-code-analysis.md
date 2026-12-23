# Dead code analysis

**Purpose.** Find code nothing uses: exports, functions, files, dependencies and paths that
can no longer be reached. Removing it is the cheapest refactoring there is, and a wrong
removal is among the costliest, so the method is mostly about proving absence of use.

**Applies to.** Source files and package manifests. Not to: generated code, vendored code,
database migrations and other history that is kept on purpose (record those as exceptions,
`not-applicable`).

## Method

1. For each file of the scope, list what it exposes (exports, public members, registered
   handlers) and, for a manifest, what it declares (dependencies, scripts, entry points).
2. For each exposed name, search the whole repository, not only your scope, for uses:
   imports, re-exports, calls, references in tests, in configuration and in documentation.
3. Before calling anything unused, rule out use that a name search does not see:
    - **Dynamic loading**: an import, require or lookup whose target is built at run time
      (a template string, a variable, a path joined from a directory listing). Search for the
      file's directory name and for the mechanism, not for the export's name.
    - **Registries and configuration**: names listed in JSON, YAML or environment files that
      a loader turns into modules, routes, jobs or plugins.
    - **Entry points**: files a manifest, a build tool, a framework convention (a routes or
      pages directory, a naming pattern) or a command line starts directly.
    - **Public surface**: an export of a package that other repositories may import. It is
      unused here, not dead; report it as a question, with low confidence.
    - **Reflection and string keys**: access by computed property, decorators, dependency
      injection by name.
4. Ask for history when it decides the case: a `file-history` request for a file that looks
   abandoned or freshly added (something added last week may be waiting for its caller), a
   `symbol-history` request to see when the last use of a name was removed. When the brief
   names shared evidence, `change-frequency` shows which files nobody has touched.

## Evidence standard

A finding names the file, the lines and the symbol, states where you searched, and says for
each check of step 3 why it does not apply. "No import found" alone is not evidence.

## False positives to expect

Plugins and handlers loaded by name; framework entry files; exports kept for an external
consumer; code used only by tests (say so: it may be test support, not dead code); type-only
exports; feature-flagged paths.

## Output

Findings of type `refactoring` with method `dead-code-analysis`. Confidence `high` only when
every check of step 3 is ruled out with evidence. Recommend removal, never rewrite.

## Limits

Static search cannot prove a name is unused in a system that loads code by name; say what
you could not rule out under `uncertainties`.

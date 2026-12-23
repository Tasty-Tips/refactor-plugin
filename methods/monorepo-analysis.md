# Monorepo analysis

**Purpose.** Judge the workspace as a structure: whether packages have clear
responsibilities, depend on each other in one direction through declared interfaces, and
whether the manifests tell the truth about that.

**Applies to.** The workspace manifest, every package manifest, the entry file of each
package, and every import that crosses a package boundary.

## Method

1. Draw the package graph from the manifests (declared dependencies) and, separately, from
   the code (imports that cross a package boundary). Compare them:
    - an import of a package that the manifest does not declare;
    - a declared dependency no code uses;
    - an import that reaches into another package's internals (a path into its source tree)
      instead of its declared entry point.
2. Look for cycles between packages, directly or through a third.
3. For each package, state its responsibility in one sentence. Flag a package you cannot
   describe that way, and code that sits in the wrong package (a shared helper living in an
   application, an application concern living in a shared package).
4. Check that the layering the repository states (in its convention files, if the project
   config names any) is the layering the imports follow.
5. Note what is consistent and should stay: one direction of dependency, one entry point per
   package, uniform scripts.

## Evidence standard

A finding cites the manifest line and the importing file and line. A claimed cycle lists
every edge of the cycle.

## False positives to expect

Development-only dependencies used by tooling rather than code; type-only imports; test
code that reaches into internals on purpose; a workspace protocol or alias that makes a
declared dependency look undeclared.

## Output

Findings of type `refactoring` with method `monorepo-analysis`. Dependency declarations that
are wrong but harmless today are low-impact findings, not report-only.

## Limits

This method reads manifests and imports; it does not build the project or resolve aliases
defined in build configuration unless you read that configuration. Name any alias you could
not resolve under `uncertainties`.

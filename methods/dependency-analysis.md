# Dependency analysis

**Purpose.** Find third-party packages the repository carries without need, declares
wrongly or uses twice over for one job. Every dependency is code somebody has to update;
the aim is that each one is used, declared where it is used, and the only one of its kind.

**Applies to.** Every manifest, and the source files that import from outside their package.

## Method

1. From each manifest list the declared dependencies and their table (needed at run time,
   for development, expected from the host).
2. For each one, search the package for its use: imports and requires, sub-path imports,
   the names of its command-line programs in scripts, and configuration files that name it
   as text (presets, plugins, loaders, reporters, type packages). A dependency nothing
   names is a candidate.
3. The other way round: for each import of a package that is not in the repository, check
   that the importing package's own manifest declares it. One that works only because a
   neighbour or the workspace root declares it is a candidate.
4. Check the table: a package the shipped code imports that is declared for development
   only, a build or test tool declared as needed at run time.
5. Look for overlap: two packages that do the same job (two date libraries, two HTTP
   clients, two test runners), and one package in versions that differ between manifests
   without a stated reason.
6. For each candidate, say what removing or moving it changes: the manifest line, the
   imports, and what else pulls the package in.

## Evidence standard

An unused dependency cites its manifest line and names the searches that found nothing
(the package name, its programs, the configuration files looked at). An undeclared one
cites the import and the manifest that lacks it. An overlap cites one use of each.

## False positives to expect

A package named only in a configuration file, as a string or by a short form of its name
(a preset, a plugin, an environment). A package needed because another one expects it from
its host. Type packages. A package loaded by a name built at run time, or used by a script
outside the source tree. Two libraries side by side during a migration that is documented.
Dependencies between the workspace's own packages are for `monorepo-analysis`, when it
runs.

## Output

Findings of type `refactoring` with method `dependency-analysis`. A known vulnerability in a
version is not this method's to find; when the repository itself documents one, report it
as `report-only` with its severity.

## Limits

No package manager runs here: installed versions, advisories, licences and the size of what
is installed are out of sight, and lockfiles are left out of the inventory. A dependency you
could not rule out as used goes under `uncertainties`, not into a finding.

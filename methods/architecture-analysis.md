# Architecture analysis

**Purpose.** Judge how the code is divided: whether each unit (package, module, layer) has
one responsibility, whether dependencies run in one direction, and whether each fact and
each rule has one home. The aim is a structure in which a change stays where it belongs.

**Applies to.** Source files and package manifests. Where the project config names
convention files, the layering they state is the one to measure against; where it names
none, the layering is what the manifests and the imports show.

## Method

1. State the intended structure in a few sentences before judging it: which units exist,
   what each is for, which may depend on which. Take it from the convention files and the
   manifests; say when you had to infer it. The brief names the convention files: read them
   first, also when they are not in your list. A departure from a structure you inferred,
   which no convention file and no manifest states, is an uncertainty, not a finding.
2. Follow the imports of every file in your list and compare them with that structure:
    - a dependency against the stated direction (a library that imports an application, a
      lower layer that imports a higher one);
    - a cycle between units, directly or through others: name every edge;
    - a unit that reaches past another's entry point into its internals.
3. For each unit, look for responsibilities that do not belong together: a module that
   changes for unrelated reasons, a file other files import for unrelated things, a
   "utilities" unit that has become a second home for domain rules.
4. Look for competing sources of truth: one rule, constant, shape or mapping kept in two
   places that can disagree, where neither is derived from the other.
5. Use the shared evidence when the brief names it: `co-change` lists files that are
   committed together; files of different units that always change together suggest a
   boundary in the wrong place. For one file, a `co-change` evidence request gives the same
   for its whole history.
6. For each candidate, name the smallest change that would put it right (move a function,
   invert a dependency, introduce an entry point) and what that change would cost. A finding
   without such a change is an observation: record it under `uncertainties`.

## Evidence standard

A finding names the importing file and line and the imported file for every edge it rests
on, and quotes or cites the statement of the intended structure it breaks (a convention file
and its line, or a manifest). A responsibility finding names at least two unrelated reasons
to change, each with a place in the code.

## False positives to expect

A documented extension point (plugins, handlers or routes loaded by name or from a
registry): indirection on purpose is not a boundary violation. A composition root or entry
file that imports widely because wiring is its job. Test code that reaches into internals.
Type-only imports that create no run-time dependency. A shared kernel that everything
imports and that imports nothing. Two units that look alike but serve different owners.

## Output

Findings of type `refactoring` with method `architecture-analysis`. Confidence `high` only
when the intended structure is written down in the repository and the code plainly departs
from it; `medium` when you inferred the structure. Record a structure that holds as a
positive pattern: it tells later work what to keep.

## Limits

You read imports, manifests and conventions; you do not run the build, so aliases and
generated wiring are visible only as far as their configuration is in your list. Run-time
coupling (shared tables, queues, events) shows in the code only where both ends name the same
thing: say which of those you looked for.

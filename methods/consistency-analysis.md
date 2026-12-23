# Consistency analysis

**Purpose.** Find places where the code solves the same kind of problem in different ways
without a reason: error handling, validation, logging, naming, module layout, how results
and failures are returned. Each needless variant is something every reader must learn and
every change must choose between. Separately: say where a stated convention itself no
longer serves, instead of enforcing it blindly.

**Applies to.** Source files and tests. The conventions to measure against are the files
the project config names (`conventions`); read them first. Where the config names none, the
convention is what the clear majority of the code does.

## Method

1. List the conventions that apply to your files, each with where it is stated (file and
   line) or, if unwritten, with the count that makes it the majority ("11 of 12 modules
   throw; one returns null").
2. Compare each file with them. A deviation is a finding only when:
    - it is the same kind of problem (a failure is a failure, a lookup is a lookup); and
    - nothing in the code, its comments or the conventions gives a reason for the
      difference; and
    - a reader or caller pays for it (a caller must handle two shapes of failure, a search
      for the usual name misses this case).
3. Look for competing patterns where neither is the convention yet: two ways that each have
   a real share of the code. Report the pair once, name both shares, and recommend which to
   keep and why.
4. When the brief names shared evidence, read `markers` and `suppressions`: a rule switched
   off in many files is a convention the code does not follow, which is a finding about
   the rule or about the code. Say which.
5. Challenge the conventions separately. Where a stated convention is broken by most of the
   code, contradicts another one, or forces worse code, report that as its own finding
   against the convention file, not as many findings against the code.

## Evidence standard

A finding cites the convention (file and line, or the counted majority) and the deviating
code (file, lines, symbol), and says what the deviation costs. A finding against a
convention cites the convention and at least two places that show the problem.

## False positives to expect

A documented exception: a convention file or a comment that names the case. A difference
with a reason in the problem (a lookup with a fallback is not a failure; a boundary module
validates where inner modules trust). Code that predates a convention and is slated to
stay as it is. Style a formatter or linter already owns. Tests, which follow their own
conventions. A single unusual name.

## Output

Findings of type `refactoring` with method `consistency-analysis`. Confidence `high` when
the convention is written down and the deviation has no stated reason; `medium` when the
convention is a counted majority. A missing convention is not a finding; a contradiction
between two written ones is.

## Limits

You see the conventions the config names and the files of your list. A convention kept in
people's heads, or enforced by a tool whose configuration you did not read, is invisible
here: name the ones you suspect under `uncertainties`.

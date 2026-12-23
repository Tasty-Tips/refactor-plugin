# Complexity analysis

**Purpose.** Find code that is harder to understand and change than its task requires:
deep nesting, long functions that do several things, state that many branches touch,
parameters that switch behaviour, indirection that hides a simple flow. The aim is less to
keep in mind at once, not a lower score on a metric.

**Applies to.** Source files.

## Method

1. Read each file of your list for what a newcomer must hold in mind to change it safely.
   Mark the functions where that is a lot:
    - nesting four or more levels deep, or conditions repeated in several branches;
    - one function with several jobs (parse and validate and act), told apart by flags or
      modes;
    - mutable state written in many places, or far from where it is read;
    - layers that only pass a call on, or an abstraction with one implementation and no
      second in sight.
2. For each candidate, decide whether the complexity belongs to the problem or to the
   code. The test: describe what the function does in two sentences. If the description is
   simple and the code is not, the difference is the finding. If the description is long
   because the rules are, it is not.
3. Weigh it by how often the code changes. When the brief names shared evidence, read
   `change-frequency`: complicated code that changes often costs every time; complicated
   code nobody has touched in years may be best left alone (say so, with low impact).
4. Name the simplification concretely: early returns in place of nesting, one function per
   job, a table in place of branches, a parameter object, removing a layer. A finding that
   only says "too complex" is not one.
5. Check that the behaviour is pinned down before recommending a rewrite: are there tests
   for the branches? If not, say that characterisation tests come first.

## Evidence standard

A finding names the function, its lines, and the concrete things that make it hard (the
nesting depth at a line, the flag and where it switches behaviour, the places the state is
written). It states the simpler shape and what would stay the same for callers.

## False positives to expect

Long but flat code: a lookup table, a `switch` with one line per case, a list of
registrations, a schema. Many branches, each trivial, are easy to read and easy to change.
Generated code. A parser, a state machine or an algorithm whose complexity is the problem's
own. Defensive checks at a system boundary. Length alone, line count alone and a
cyclomatic number alone are never a finding.

## Output

Findings of type `refactoring` with method `complexity-analysis`. Confidence `high` when the
simpler shape is evident and the behaviour is covered by tests; `medium` when the code is
untested or you could not see every caller.

## Limits

No metric tool runs here: candidates are found by reading, so in a large list say which
files you read in full and which you skimmed (`coverage`). You judge readability for a
competent newcomer to the codebase, which is a judgement: state it as one.

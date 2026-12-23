# Duplication analysis

**Purpose.** Find logic that exists more than once and would have to change together:
copied functions, parallel implementations of one rule, the same constant or shape defined
in several places. The aim is fewer places to change, not fewer lines.

**Applies to.** Source files and tests across the whole scope, especially across package
boundaries, where each owner sees one copy.

## Method

1. Look for textual copies: functions with the same body, blocks that differ only in names,
   constants and literals repeated with the same meaning.
2. Look for semantic copies: different code that implements the same rule (two validators
   of one format, two mappers of one shape, two retry loops with the same policy).
3. For each candidate, decide whether the copies are **the same knowledge**:
    - Would a change to the rule have to be made in every copy? Then it is duplication.
    - Do the copies merely look alike today, and belong to things that change for different
      reasons? Then merging them couples what should stay apart. Record it as a positive
      pattern or leave it out.
4. Ask for history where it decides the question: a `file-history` request for each copy
   shows whether they have changed together or apart, and a `co-change` request for one
   copy lists the files committed with it. When the brief names shared evidence, `co-change`
   holds the pairs of files that are most often committed together.
5. Weigh the cost of the shared version: a new dependency between packages, a wider public
   surface, a generic function with flags that is harder to read than two plain ones.

## Evidence standard

A finding names every copy (file, lines, symbol), says what is identical and what differs,
and answers step 3 in a sentence. One evidence entry per copy.

## False positives to expect

Test fixtures and table rows that repeat on purpose; generated code; boilerplate a framework
requires; two short functions that share a shape but not a meaning; code duplicated across
a boundary that must not depend on the other side.

## Output

Findings of type `refactoring` with method `duplication-analysis`. The recommendation names
where the single version should live and what each copy would import. Confidence `high` only
for copies that are the same knowledge and have a natural common home.

## Limits

Similarity is found by reading and searching, not by a clone detector; large scopes may hold
copies you did not meet. Say which parts you compared under `coverage`.

# Test quality analysis

**Purpose.** Judge whether the tests would catch a defect and what they cost to keep: tests
that cannot fail, tests that restate the implementation, tests bound to details a
refactoring must be free to change, several tests for one thing, and behaviour that matters
and has none. The aim is defects caught per unit of upkeep, not a count or a percentage.

**Applies to.** Test files. Read the code under test as far as needed to judge a test; it
is not yours to cover. Where the project config names a convention file for testing, it is
the standard.

## Method

1. For each test, ask what defect in the code under test would make it fail. Mark the ones
   where the answer is "none" or "only a rewrite":
    - no assertion, or an assertion that holds for any result (truthiness of an object, the
      type of a function, "does not throw" where throwing is not the risk);
    - the expected value computed by the same logic as the code under test;
    - assertions on what a mock was called with where the observable result is available
      and is the contract;
    - everything of substance replaced by test doubles, so the test checks the doubles.
2. Look for tests bound to the implementation: private functions imported from internals,
   call order, exact log or error text that no caller depends on, snapshots of large
   structures nobody reads.
3. Look for duplicate coverage: the same behaviour asserted at several layers or in several
   files with nothing new in each. Name the one that should keep it.
4. Look for upkeep cost: shared fixtures that many tests depend on and few understand,
   sleeps and real time, order dependence, set-up longer than the test.
5. Look for gaps only where they matter: a branch that handles failure, a boundary value, a
   public function without any test. Name the behaviour and the missing case; do not ask
   for coverage in general.
6. Before reporting a test as brittle, check whether what it pins down is the contract. An
   exact output is right when the output format is what callers rely on.

## Evidence standard

A finding names the test (file, lines, its title) and states the defect it would miss or
the change it would wrongly fail on. A gap names the code (file, lines, symbol), the
behaviour and the missing case. One evidence entry for the test and one for the code it is
about.

## False positives to expect

Exact-output assertions where the format is the contract. Table-driven tests whose rows
look alike. An integration test that exercises several units on purpose. A deliberately
simple smoke test beside thorough ones. Call-count assertions where the count is the
contract (exactly once, deduplication, throttling). A test for a regression that looks
oddly specific because the bug was.

## Output

Findings of type `refactoring` with method `test-quality-analysis`. Recommend the change to
the test (assert the result, replace the recomputed expectation with a literal, delete the
duplicate and name the survivor). A defect in the code under test that you meet on the way
is `report-only`.

## Limits

No test runs here and no coverage report is read unless the brief names one: whether a
test passes, how long it takes and which lines it reaches are not known. Mutation testing
would answer step 1 exactly; this method answers it by reading.

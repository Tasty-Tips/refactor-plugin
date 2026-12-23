# Performance analysis

**Purpose.** Find work the code does that grows faster than it has to, or that is done
again for nothing, where the size of the input makes it matter. Speed for its own sake is
not the aim: a slow path nobody waits for is not a finding.

**Applies to.** Source files. Start with the paths that run often or on much data: request
handlers, jobs over whole tables, loops over collections, rendering, start-up.

## Method

1. For each candidate path, establish the size of its input from the repository itself: a
   documented volume, a limit in a query or a schema, the source of the collection, the
   schedule of the job. Write the number and where it comes from. No number, no finding
   above low severity.
2. Look for growth that the input size makes visible:
    - a search through a list inside a loop over another (a map or a set by key does it in
      one pass);
    - a query, a request or a file read per element, where one would fetch them all;
    - a collection copied, sorted or serialised again in every step of a loop;
    - everything loaded into memory where a page, a stream or an aggregate in the database
      would do.
3. Look for work done again: the same value computed per call that depends on nothing that
   changed, a client, a pool or a compiled pattern created per request.
4. Look for waiting that is not needed: independent calls awaited one after another,
   blocking work on a thread that serves requests.
5. For each candidate, name the cost in terms of the size (n·m comparisons, n round trips)
   and what the user or the system would notice.

## Evidence standard

A finding names the loop or call (file, lines, symbol), the size of the input with its
source, the cost as a function of that size, and the change that would lower it. Where the
repository holds a measurement (a benchmark, a trace, a recorded timing), cite it. Without
one, say that the cost is derived and not measured, and name the measurement that would
settle it.

## False positives to expect

A search in a short, fixed list (a registry, an enumeration): the map would be slower to
read and no faster. Quadratic code on an input the schema or the caller keeps small.
Sequential calls that must be sequential (order, back-pressure, a rate limit). Code that
runs once at start-up or in a test. A cache that would have to be invalidated for a gain
nobody notices.

## Output

Findings of type `report-only` with method `performance-analysis`, each with a `severity`
from the input size found, not from the pattern: `high` only where normal use reaches the
size. They are reported to the operator and never planned: a performance change needs a
measurement before and after, which an audit does not take.

## Limits

Nothing is run or measured here. Query plans, network latency, caches in front of the
service and the behaviour of the runtime's optimiser are out of sight; say so where the
conclusion depends on them.

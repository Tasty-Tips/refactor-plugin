# API analysis

**Purpose.** Judge the interface a service offers over the network: whether its routes take
only what they expect, answer in one way, and leave to other layers what is not theirs.

**Applies to.** Source files of packages that serve HTTP: routes, handlers, middleware and
the code they call directly.

## Method

1. List the routes: method, path, the inputs each takes (body, query, parameters, headers),
   what it returns and with which status codes. Read the convention files for the rules the
   repository sets for them.
2. Inputs: does every route declare and check each input it uses, by the means the others
   use? Follow an unchecked one to the place it is used, and say what a wrong value does.
3. Answers: compare the shape of results and of errors across routes, the status codes for
   the same situation, paging and limits on every list, and names and formats of the same
   field.
4. Weight: what does a handler do before it answers? Look for long work that belongs in a
   job, and for rules of the subject written in the handler that a second route will need.
5. Contracts: find who calls the routes (clients in the repository, a published schema) and
   whether what they expect is what is returned. A schema and a type kept by hand side by
   side will drift.
6. Changes to the outside: repeated requests to a route that creates something, and the
   order of storing and announcing.

## Evidence standard

A finding cites the route (file, lines) and either the rule or the other routes it departs
from, with one request that shows the difference.

## False positives to expect

A route that takes no input needs no input schema. A check done by a layer the repository
names in front of the service. A route kept for old clients and marked so. A different
shape that a standard or an outside caller prescribes. A framework's default (a parser, an
error answer) that the code relies on without saying it.

## Output

Findings of type `refactoring` with method `api-analysis` for structure: a missing
declaration, two shapes for one thing, logic in the wrong layer. When the missing check lets
a wrong value do damage today, or lets a caller do what it may not, report it as
`report-only` with a severity instead.

## Limits

The service is not run. Settings of the server, the gateway and the framework's defaults are
known only as far as the repository shows them; name the default you relied on.

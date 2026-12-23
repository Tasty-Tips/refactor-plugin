# Technology evaluation

**Purpose.** Find places where the repository maintains by itself what the platform, the
language or an established library already offers, or relies on something it would do better
without; and weigh a change honestly, its cost of coming and of leaving included.

**Applies to.** Source files and manifests.

## Method

1. Look for general-purpose code the repository wrote itself: parsers of standard formats
   and of command lines, date arithmetic, retry and queue logic, validation, deep
   comparison, escaping. Code about the repository's own subject is not a candidate.
2. For each, look first at what is already there: the standard library of the runtime
   version the manifests or the build name, then the dependencies the repository already
   has. A new dependency comes last.
3. Look at the declared technologies the other way: one used for a fraction the platform
   now covers, one the repository's own documents call abandoned or in the way.
4. For each candidate, compare what the repository needs (read every caller) with what the
   alternative offers. Name what would behave differently: messages, edge cases, formats.
5. Weigh it on: what is gained in code nobody has to maintain; maturity and maintenance;
   licence; compatibility with the runtime and the other dependencies; the cost of the
   migration; the cost of getting out again; what it adds to install, build and learn.
   Doing nothing is one of the options.
6. Drop the candidate when the code is small, tested and stable. Recommend a change only
   where the gain is plain without knowing the future.

## Evidence standard

A finding cites the code or the dependency (file, lines, symbol), its callers, the
alternative by name with the version it needs, and the manifest or build file that shows
the version is met. Mark every statement about the alternative that rests on your general
knowledge and not on the repository, and name what the operator should look up in its
official documentation before deciding.

## False positives to expect

A few lines that are simpler than the dependency that would replace them. A narrow writer
for the repository's own output, where a library would bring a format's every corner. A
choice a decision record explains. Code that looks like a known library and differs on
purpose. A newer or more popular tool with no problem here to solve.

## Output

Findings of type `refactoring` with method `technology-evaluation`, with the options and
their trade-offs in the `recommendation`. The confidence is `high` only when the alternative
is in the platform or a dependency already present and its behaviour is certain.

## Limits

There is no access to the network: maintenance, licences, advisories and current versions
come from general knowledge that may be out of date. Never state them as checked. A
technology nobody can judge from here is an entry under `uncertainties`.

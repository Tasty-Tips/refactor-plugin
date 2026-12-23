# Observability analysis

**Purpose.** Judge whether someone who was not there can tell from the outside what the
system did and why it failed: errors that keep their cause, log lines that carry the ids
needed to follow one case, and one way of doing both.

**Applies to.** Source files that handle errors, log, measure or trace: request handlers,
jobs, clients of other services, start-up code.

## Method

1. Find the convention: what the convention files say about logs and errors, or else what
   the clear majority of the code does (logger, levels, field names, event names, how an
   error is passed).
2. Go through every place an error is caught:
    - is the error itself recorded or passed on, or only the fact that there was one;
    - does the record say which order, user, file or request was concerned;
    - is one failure logged once, or again at every level it passes;
    - is it swallowed: caught, and nothing said or returned.
3. Go through the log calls: a message that means something without the source open, ids as
   fields and not inside a sentence, a level that matches what happened, nothing secret or
   personal that the case does not need.
4. Look at the edges of the system: a call to another service or a job whose failure or
   retry leaves no trace, a background task that can stop without anyone knowing.
5. Compare the findings: many places with one shortcoming are one finding about the shared
   way of logging, with the places as evidence.

## Evidence standard

A finding cites the call or the catch (file, lines, symbol), the convention it departs from
(document or two places that follow it), and one failure that could not be explained from
what is recorded.

## False positives to expect

Output that is the program's result and not a log: a command-line tool writing to standard
output. An error that is not logged because it is thrown on to a caller that logs it with
the ids. A quiet catch around something that is allowed to fail, with a comment that says
so. Logging in tests and one-off scripts. Fewer log lines than you would write.

## Output

Findings of type `refactoring` with method `observability-analysis` for a departure from the
repository's own way, or for one shared helper where many places do it by hand. A design
that does not exist yet (tracing, metrics, a new logging library) is one finding of low
confidence at most, separate from the defects. An error that is lost and leaves the system
in a wrong state is a bug: `report-only`, with a severity.

## Limits

What the platform adds around the code (request ids, collected output, dashboards, alerts)
is out of sight unless the repository configures it. Say what you assumed.

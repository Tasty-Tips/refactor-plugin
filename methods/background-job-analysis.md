# Background job analysis

**Purpose.** Judge work that runs outside a request: whether a job can run twice, late,
beside itself or not at all without doing harm, and whether anyone would know.

**Applies to.** Source files of packages that use a queue, a scheduler or a worker: job
handlers, the code that enqueues them, and the worker's set-up.

## Method

1. List the jobs: name, what enqueues it, its data, its retries and delay, its schedule, how
   many run at once, and every effect it has (rows, messages, files, other services). The
   settings are often at the place that enqueues, not in the handler.
2. For each job with retries, or on a queue that delivers at least once, run it twice in
   your head and stop it between each two effects. What is done again on the next attempt?
   An effect outside the database (a mail, a payment, a call) before the record that it
   happened is the usual fault.
3. Two at once: can the same job for the same subject run side by side, and what does the
   second one overwrite?
4. Data: does the job carry an id and read the current state, or a copy that is old by the
   time it runs? Does it check for itself what the request had checked?
5. Failure: is an error thrown so that the queue sees it, or caught and lost? What happens
   after the last attempt? Is a wrong input retried for nothing?
6. Size and time: a job over everything that cannot continue where it stopped, no limit on
   the time of a call, one long job that holds up short ones.
7. Compare the jobs: one way to enqueue, one shape of settings, names in one place.

## Evidence standard

A finding cites the effect and the missing guard (file, lines, symbol), the setting that
makes the job run again (the retries, the schedule), and the sequence of events that does
the harm.

## False positives to expect

An effect that is the same when repeated: an update to a fixed value, an insert that
resolves its own conflict, a file written whole. A guard at another place: a job id that
keeps duplicates out, a key the other service honours, a lock. A job without retries whose
loss is stated to be acceptable. A schedule that cannot overlap.

## Output

Findings of type `refactoring` with method `background-job-analysis` for structure: settings
repeated by hand, handlers that mix several jobs, no shared way to make a job safe to
repeat. A job that does harm when it is repeated or lost is a bug: `report-only`, with a
severity from how often the sequence can occur and what it costs.

## Limits

The queue is not run. What the broker does on a crash, a timeout or a redeployment is known
from the library's documentation, not from here: name the behaviour you assumed.

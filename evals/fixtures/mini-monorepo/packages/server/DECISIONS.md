# Decisions

Newest first. A decision that was replaced stays here, marked as such.

## 2025-09: jobs run on a queue in Redis

A request answers before the mail is sent. Replaces the decision of 2025-03.

## 2025-03: mails are sent inside the request (superseded 2025-09)

One process, no queue. Dropped when the mail provider's slow days made orders time out.

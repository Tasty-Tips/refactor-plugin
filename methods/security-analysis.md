# Security analysis

**Purpose.** Find places where someone who should not be able to can read, change, run or
stop something: input that reaches an interpreter, a missing or misplaced permission check,
a secret in the wrong place, trust in data that crossed a boundary. This is a review of the
code as a whole, not a penetration test.

**Applies to.** Source files, configuration, database migrations and manifests.

## Method

1. Draw the trust boundaries first: where data enters from outside (requests, messages,
   files, the environment, other services), who the caller is at each, and where the
   repository says that is decided (a gateway, a middleware, database policies).
2. Follow the untrusted values inward to where they are interpreted:
    - a query, a command line, a path, a template, a regular expression or a URL built by
      joining strings;
    - a module, a class or a property chosen by a name from outside;
    - markup rendered without escaping; data deserialised into objects with behaviour.
      A validated length or type is no protection where the value is still interpreted.
3. For each entry point that reads or changes something owned by someone, find the check that
   this caller may do this to this object. Presence of a sign-in is not that check.
4. Look at secrets and personal data: credentials in source or configuration, either in a
   log line or an error returned to the caller, keys that reach client code.
5. In configuration and migrations look for rights wider than the use: a workflow token
   that can write, a grant to everyone, a policy that is switched off, a wildcard origin.
6. For each candidate, write the path from the attacker's input to the harm, step by step.
   A step you cannot show lowers the confidence or drops the finding.

## Evidence standard

A finding names the entry point, the place of interpretation or the missing check, and every
step between them with file and lines. Describe the weakness and the repair, not a working
attack: no payloads, and never the value of a secret, only where it lies.

## False positives to expect

A value checked against a fixed list before it is used to build a name. A parameterised
query, however it is formatted. A check done by a layer the repository names (a gateway in
front of the service, policies in the database): name it and look whether it holds. Test
credentials and example hosts. A dependency that merely sounds dangerous.

## Output

Findings of type `report-only` with method `security-analysis`, each with a `severity`:
`critical` for what an outsider can use today, `high` when it takes an ordinary account,
lower when it takes a second fault. They are reported to the operator and never planned: a
security fix is made at once and on its own, not as part of a refactoring.

## Limits

Nothing is run, no advisory database is consulted, and the deployment (network rules,
secrets in the environment, the gateway's own rules) is out of sight. State which of these
the conclusion rests on. A clean result means nothing was found by reading, not that the
code is secure.

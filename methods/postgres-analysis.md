# PostgreSQL analysis

**Purpose.** Judge how the repository uses its PostgreSQL database: whether the schema says
what the code relies on, whether queries ask for what is needed in as few trips as needed,
and whether rules live in one place.

**Applies to.** Database migrations and SQL files, and source files of packages that talk to
PostgreSQL. A `.sql` file of another database is listed too: account for it as
`not-applicable`, with that reason.

## Method

1. Read the migrations in order and write down the schema they end in: tables, keys,
   constraints, indexes, policies, functions. Judge that end state, not the steps.
2. Schema: a rule the code relies on that no constraint holds (uniqueness, a fixed set of
   values, a required relation); a foreign key without an index on a table that is joined or
   deleted through it; a type that does not fit (money as a float, a time without a zone);
   an index another one covers.
3. Queries: list them with their callers and look for
    - a query per row of an earlier result, where a join, an array parameter or an aggregate
      answers in one;
    - a filter or an order no index serves on a table that grows;
    - rows or columns read and thrown away; a list without a limit;
    - several changes that belong together without a transaction.
4. One rule in several places: the same condition or calculation written in SQL, in the code
   and in a policy, and able to differ.
5. Migrations as changes: a step that rewrites or locks a large table, one that breaks the
   code version that runs while it is applied. Only for steps not applied everywhere yet; if
   you cannot tell, say so.

## Evidence standard

A finding cites the query or definition (file, lines) and, for a query, the caller that sets
how often it runs. A claim about an index names the columns and the migration that would
have created it. No plan is available: say that the cost is derived.

## False positives to expect

Migrations are history: a column added and later dropped, a table created and renamed, is
not dead schema and an applied migration is never edited. A missing index on a table that
stays small. A sequential read of a whole table that needs the whole table. A repeated
query that must see a value another one has just changed. Denormalised data kept on purpose
and documented.

## Output

Findings of type `refactoring` with method `postgres-analysis`; a change to the schema is
recommended as a new migration. A query that can lose or expose data is `report-only`, with
a severity.

## Limits

No database is reached: row counts, plans, locks and what was changed by hand are out of
sight. When the repository offers a local or test database, name the query that would settle
an open question under `uncertainties`; production is never the place to ask.

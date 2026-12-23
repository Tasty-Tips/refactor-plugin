# Type safety analysis

**Purpose.** Find places where the code claims more about its data than it knows: types and
contracts that nothing enforces, data from outside trusted as it arrives, states the types
allow and the logic cannot handle, and declarations that have drifted from the schema or
the code they describe. The aim is that a wrong value fails where it enters, not three
calls later.

**Applies to.** Source files, in typed and untyped languages alike. In an untyped language
the contracts are the documented shapes, the validation code and what callers rely on.

## Method

1. Find the boundaries in your files: where data enters from outside the process or the
   module's trust (parsed JSON, request bodies, environment and configuration, database
   rows, messages, command-line input, another package's untyped return).
2. At each boundary, compare what is claimed with what is checked:
    - a declared or documented shape given to data nobody validated (a cast, an annotation
      or a doc comment on a parse result);
    - a check that covers part of the shape the code then uses;
    - a value used arithmetically or as a key without knowing its type.
3. Inside the boundaries, look for claims the code breaks itself:
    - escapes from the type system: casts, non-null assertions, `any`-like types and
      suppressed checks. When the brief names shared evidence, `suppressions` lists them.
      Each is a candidate, not a finding: read why it is there;
    - a declared type wider or narrower than what the function returns or accepts;
    - states that should be impossible but can be built (two flags that exclude each other,
      an optional field that is required in one mode);
    - one shape declared twice (a type and a schema, a model and a query result) that can
      disagree.
4. For each candidate, follow the value to a place where a wrong one does harm, and name
   that place. No harm reachable: lower the impact or drop it.
5. Recommend the narrowest repair: validate at the boundary and derive the type from the
   validation, make the invalid state unrepresentable, derive one declaration from the
   other.

## Evidence standard

A finding names the boundary or declaration (file, lines, symbol), what is claimed, what is
checked, and one concrete wrong value with the place it would go wrong.

## False positives to expect

An untyped codebase that is untyped by convention: the absence of annotations is not a
finding, and neither is a function without a declared parameter type. A value typed as
unknown or any that is immediately converted or validated: that is the honest type. An
assertion or suppression with a comment that gives a reason that holds. Data a module
reads from its own package's files or constants. Checks an upstream layer demonstrably
performs: name the layer and the line.

## Output

Findings of type `refactoring` with method `type-safety-analysis` when the repair is a
change of structure (a validation at the boundary, a derived type). A wrong value that is
reachable today and does damage is a bug: report it as `report-only`, with the same
evidence and a severity.

## Limits

No type checker or schema validator runs here. You do not see values at run time or the
checker's own configuration unless it is in your list; say which strictness settings you
assumed.

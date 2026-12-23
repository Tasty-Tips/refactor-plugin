# React analysis

**Purpose.** Judge components and hooks as React sees them: state that is kept once, effects
that only talk to the outside, and boundaries that let a part of the screen change alone.

**Applies to.** Source files of packages that use React: components, hooks, contexts and the
helpers they share.

## Method

1. For each component and hook, write down its state, what each piece is derived from, and
   its effects with what they synchronise.
2. State: a value that can be computed from props or other state and is stored besides
   (often an effect that sets state from its own dependencies: one render late, and able to
   disagree); two pieces that must change together; state held higher than anyone needs it,
   or copied down and edited in two places.
3. Effects: what is this one connected to outside React? None: it is a computation or an
   event handler. For the others check the clean-up, the dependency list against what is
   used, and what happens when an answer arrives after the next request.
4. Components: one that does several jobs a reader has to separate, properties passed
   through several levels that only the last one uses, a boolean per variant, a component
   defined inside another, a list keyed by its index although its order changes.
5. Repetition: the same fetch, form or list handling written in several components, where one
   hook or component of the repository exists or would do.
6. Memoisation: only where a child that is expensive, or an effect, depends on the identity;
   a compiler that does it, if the build configures one, makes this moot.

## Evidence standard

A finding cites the component or hook and the lines of the state or effect, says what the
value is derived from or connected to, and what the user sees when it goes wrong.

## False positives to expect

An effect that subscribes to something outside and cleans up after itself, or that loads
data and ignores a late answer: that is what effects are for. State that starts from a prop
and is then the user's own. A large component that is one long, flat description. A missing
`memo` nobody would notice. A pattern of an older version the repository still targets.

## Output

Findings of type `refactoring` with method `react-analysis`. Behaviour that is wrong for the
user today (a lost input, a stale answer shown) is `report-only`, with a severity.

## Limits

Nothing is rendered or profiled. The React version and the compiler settings are read from
the manifests and the build configuration; name them when a finding depends on them.

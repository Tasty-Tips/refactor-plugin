# Documentation analysis

**Purpose.** Find documentation that misleads: instructions that no longer work, statements
the code contradicts, two documents that disagree, and decisions whose reason is needed and
nowhere to be found. Missing prose is not the subject; a wrong sentence costs more than an
absent one.

**Applies to.** Documentation files: readmes, guides, conventions, decision records,
instructions to people and to coding agents, change logs.

## Method

1. For each document, list what it claims that can be checked: commands and scripts, paths
   and file names, settings and their defaults, the packages and what they are for, versions,
   the order of steps, links to other files.
2. Check each against the repository: the script exists in the manifest it is run from,
   the path exists, the setting is read somewhere and has that default, the described
   behaviour is what the code does. Search for the name before you call it missing.
3. Compare the documents with each other: one rule stated in two places and differently,
   a convention the convention files state and another document contradicts.
4. Follow the instructions in your head as a newcomer would, from the first step: a step
   that needs something no earlier step provides is a finding.
5. Look for the missing reason: code that departs from a stated convention, or a constraint
   the reader must know (an order, a limit, a workaround), where no document and no comment
   says why. Report it only where someone would undo it by mistake.
6. Prefer the repair that cannot go stale: remove a sentence the code already says, point to
   the one source, generate a list instead of keeping it by hand.

## Evidence standard

A finding quotes or names the claim (document, lines) and cites what contradicts it (the
manifest, the code, the other document). For something that does not exist, name the
searches that found nothing.

## False positives to expect

A document that records history: a decision marked as replaced, a change log entry, a
migration note. What it says was true then, and is meant to stay. A placeholder in an
example. A command that is a program of a declared dependency or of the system and not a
script. Documentation of generated or vendored code. A style, a tone or a missing section
you would have written differently.

## Output

Findings of type `refactoring` with method `documentation-analysis`: the change is to the
document, or to the code when the document states the agreed behaviour and the code departs
from it. Say which of the two you recommend and why. When following the document does harm
(data lost, a secret exposed), report it as `report-only` with a severity.

## Limits

You cannot run the commands you check. Documents outside the repository (a wiki, a ticket)
are out of sight; a link to one is neither right nor wrong here.

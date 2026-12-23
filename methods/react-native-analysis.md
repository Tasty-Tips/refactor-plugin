# React Native analysis

**Purpose.** Judge what is special about React on a phone: long lists, work on the thread
that draws, two platforms, the life cycle of an app, and what lies on the device.

**Applies to.** Source files and configuration of packages that use React Native.
State, effects and component structure in general are for `react-analysis`, when it runs.

## Method

1. List the screens and, for each, what it shows, where the data comes from and how much of
   it there can be. A documented size, a limit in the request or in the API counts.
2. Lists: a collection that can grow, rendered whole inside a scrolling container, instead of
   by a list that draws what is on screen. For the lists that do: stable keys, and rows that
   do not all redraw when one changes.
3. Drawing: work in a render, a scroll handler or a gesture that belongs elsewhere;
   animations driven from the program's thread that the platform could run; images far larger
   than their place.
4. Life cycle: subscriptions to the app, the keyboard, the network or the location that are
   not removed; polling that goes on in the background; state lost when the system ends the
   app where the user would expect it back.
5. Platforms: differences handled in many places by hand where one file per platform or one
   helper would do; insets, back button and permissions handled for one platform only.
6. The device: what is stored and where (secrets belong in the platform's secure storage),
   and native modules or configuration the app declares and does not use.
7. Accessibility of what can be touched: a role and a name, a target large enough, text that
   may grow.

## Evidence standard

A finding cites the component and lines, the size or the event that makes it matter with its
source, and the platform concerned if only one is.

## False positives to expect

A scrolling container around a few fixed rows: the simplest thing that works, and a list
component would add to it. A platform check in one place. A subscription removed by the hook
that made it. A package named only in the build configuration, such as a preset. Missing
optimisation of a screen that shows little.

## Output

Findings of type `refactoring` with method `react-native-analysis`. A crash, lost data or a
secret in plain storage is `report-only`, with a severity.

## Limits

No device and no simulator: frame rates, memory and the look of the screen are out of sight.
Native projects that are generated and not tracked cannot be judged.

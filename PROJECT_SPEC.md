# JANDay Product Specification

## Purpose

JANDay is a personal daily routine, habit, and work tracker. The initial product is for one person and stores data locally.

## Product goals

- Help the user organize and follow daily routines, habits, and work.
- Track productivity against those activities.
- Provide reminders through Android alarms and notifications.
- Show useful routine information on the Android home screen.
- Offer a web interface hosted on GitHub Pages.
- Keep personal data local; no account or synchronization service is currently specified.

## Platforms and technology

- Web interface: Vite and TypeScript.
- Android packaging and web-to-native bridge: Capacitor.
- Native Android functionality: Kotlin.
- Local persistence: SQLite.
- Android reminders: native alarms and notifications.
- Android home-screen widget: Jetpack Glance.
- Web hosting: GitHub Pages.

## Functional scope established so far

The product is intended to track daily routines and productivity. Android must support local persistence, reminders, and a home-screen widget. The web interface must be deployable to GitHub Pages.

Specific workflows, data fields, routine scheduling rules, completion behavior, reminder interaction, widget contents, and reporting are not present in the requirements available for this development start. They must be recovered from the planning discussion or agreed before implementation; this document does not infer those details.

## Quality and product constraints

- Prefer a small, maintainable architecture with few dependencies.
- Keep core data local and usable without a network connection.
- Treat Android system scheduling and notification permissions as platform concerns, not browser behavior.
- Keep the web build deployable under a GitHub Pages project-site base path.
- Do not begin feature implementation until the architecture and requirements are reviewed.

## Decisions needed before feature work

1. What is a routine item (for example, a task, habit, time block, or a mix)?
2. Which fields are required for routine items and completion history?
3. How are schedules, recurrence, time zones, missed items, and day boundaries defined?
4. What does productivity tracking mean: completion counts, streaks, duration, ratings, or another measure?
5. What are the reminder defaults and user controls? Should reminders survive reboot or time-zone changes?
6. What should the widget display and which actions should it support?
7. Is GitHub Pages a full browser-based product or a companion/demo UI for Android data? If full, what browser storage and feature parity are required?
8. Are export, backup, import, accessibility, localization, or privacy controls in the initial release?

## Out of scope until separately requested

- Cloud accounts, synchronization, collaboration, or a backend API.
- Analytics, monetization, or third-party tracking.
- Any specific productivity methodology or feature not listed above.

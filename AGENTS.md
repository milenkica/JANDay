# Development Guidelines

## Requirements and planning

- Read `PROJECT_SPEC.md` before product or implementation work; it records the agreed direction, detailed requirements, architecture proposal, and unresolved decisions.
- Before coding a new milestone, inspect the existing repository, including relevant files and configuration. Do not overwrite existing files without inspecting them.
- Present the architecture and incremental implementation plan for review before beginning implementation. For the dashboard, present the scope and proposed interactions first.
- Do not attempt the entire application in one operation. Keep changes within the approved incremental scope.
- The initial navigation is Home and Settings. Calendar, Statistics, and sleep reminders are outside the initial scope unless requirements are explicitly revised.
- The manual BLUE/RED week override is a backlog item, not initial scope; implement the automatic alternating schedule only unless requirements are explicitly revised.
- Show only the current day, with no day navigation. Schedule edits apply across each day of that week and persist in the matching BLUE/RED theme template; do not create a multi-day view or per-day exceptions without an approved requirement. In edit mode, tap an available block outside the schedule and then a time slot to add it. Tap a scheduled block to select it, then a destination slot to move it. Double-tap a scheduled block to remove it, or tap the top template section to return it. Blocks cannot overlap, and resizing is relative to duration.
- Create named blocks and durations in Settings for the chosen week template. Edit the fixed meeting's name and duration in the Home schedule editor. Keep movement reminder settings in their own section.
- Workout blocks use the internal `workout` type and walking blocks use `cardio`. All other blocks use `general`, including saved blocks. Do not display or ask users to select block types. Resolve how Work blocks are identified before implementing movement reminders.
- Movement reminders have a configurable interval, but no fixed working-hour start/end times are defined.
- Schedule movement reminders only inside scheduled Work blocks and suppress them during the team meeting block, independently of the work timer's state. The work timer only accumulates work time; it does not determine the active schedule block.
- Do not invent unspecified activity times, routine fields, target interpretation, scheduling rules, completion behavior, productivity metrics, reminder defaults, or statistics. Resolve dependent questions in `PROJECT_SPEC.md` first.
- Prefer maintainable, lightweight solutions and avoid unnecessary abstractions and dependencies.

## Architecture boundaries

- Keep the web interface and browser-safe code under `src/`; keep Android-specific code under `android/`.
- Use Vite and TypeScript for the web interface and Capacitor as the narrow connection to Android capabilities.
- Implement Android platform behavior in Kotlin, including SQLite access, AlarmManager scheduling, notifications, reboot recovery, and Jetpack Glance widget code.
- Keep personal data local. Android persistence belongs in SQLite; browser persistence uses IndexedDB with versioned migrations, transactional writes, explicit failure handling, and no reliance on unload-time writes. Treat browser data as best-effort: request persistent storage where available, handle denial/eviction, and never promise indefinite retention. Browser-local data does not synchronize with Android.
- Define clear ownership for persistence and business rules. Keep product calculations in shared browser-safe TypeScript where possible; native Kotlin should provide storage and platform services rather than duplicate product rules.
- Configure Vite for both the Capacitor WebView and the GitHub Pages project path. GitHub Pages is static hosting, not a backend or sync service.
- Do not introduce accounts, subscriptions, a backend, cloud sync, analytics, third-party tracking, or broad frameworks without an explicit change to product requirements.

## Platform behavior and privacy

- Keep Android alarms, permission handling, reboot rescheduling, notification behavior, and widget rendering out of the web UI; call them through the narrow bridge where needed.
- The Android widget shows only the current day's schedule; tapping it opens JANDay.
- Treat exact-alarm access, notification permission, Doze, Android scheduling limits, and OS-version differences as real constraints. Do not promise alarm reliability based only on a persistent notification.
- Prefer Android's built-in AlarmManager, notification, permission, and notification-channel solutions for alarms. Follow current platform guidance for exact-alarm access and graceful degradation; add no third-party alarm dependency unless an approved requirement needs it.
- Make browser/Android capability differences explicit. The browser cannot use Android AlarmManager, Glance, or the Android SQLite database.
- Personal data export is user-initiated JSON saved locally through the platform; never upload it to a service or include it in the repository.
- Never commit personal information, routine history, local databases, signing keys, secrets, generated builds, or machine-specific settings.
- Do not transmit personal routine data unless an explicit future requirement changes the local-only direction.

## Code and repository hygiene

- Use TypeScript types and Kotlin nullability deliberately; avoid untyped escape hatches and unexplained suppression.
- Keep modules cohesive and names straightforward. Avoid speculative abstractions and premature plugin layers.
- Update Markdown documentation when an approved product or architecture decision changes.
- Do not commit, push, publish, or deploy unless requested.

## Verification

- Run only checks requested for the current task or explicitly required by repository instructions.
- Report exact commands and outcomes for checks that were run. Do not claim a check passed if it was not run.

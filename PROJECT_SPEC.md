# JANDay Product Specification

## Product direction

JANDay is a lightweight personal daily routine and productivity tracker for Android. It combines daily routines, habit tracking, water and core workout tracking, walking and movement reminders, work duration tracking, scheduled alarms, and a home-screen widget. The web interface is also hosted on GitHub Pages. There are no registrations, subscriptions, or cloud accounts. Personal routine data stays local, and essential Android functionality must work offline.

The product should be clean, modern, easy to use, and built around large touch-friendly controls with minimal unnecessary navigation. Blue and red are alternating weekly themes with dark backgrounds and distinctive blue or red accents.

## Product goals

- Give the user a clear daily place to view and manage activities.
- Support routines, habits, water, exercise, movement, and work activities.
- Track completion and productivity according to the requirements below.
- Reliably track actual work time across app restarts and device reboots.
- Provide alarm-clock-style Android reminders with sound, vibration, snooze, and dismissal.
- Offer a useful Android home-screen widget.
- Keep personal information local and core Android functionality available offline.
- Allow the user to export and import personal JANDay data locally as JSON, and reset local data with confirmation. Import replaces local data after validation and confirmation. Restored stopwatches are paused.
- Deploy the web interface to GitHub Pages without publishing personal data.

## Platforms and technology

- Web interface: Vite, TypeScript, HTML, and CSS.
- Android packaging and web/native integration: Capacitor.
- Native Android functionality: Kotlin.
- Android local persistence: SQLite.
- Android scheduled alarms and notifications: native `AlarmManager` and Android notification APIs.
- Android home-screen widget: Jetpack Glance, subject to compatibility with the selected Android setup.
- Web hosting: GitHub Pages through GitHub Actions.

## Architecture direction

Keep the project simple and avoid unnecessary abstractions and dependencies.

- Keep the web interface and browser-safe code under `src/`.
- Keep Android-specific Kotlin, alarms, notification handling, and Glance code under `android/`.
- Access Android capabilities and Android-local data through a narrow Capacitor bridge.
- Keep personal Android data in local SQLite. Do not transmit it to GitHub Pages or any service.
- Define clear ownership for persistence and business rules; do not independently reimplement the same rules in TypeScript and Kotlin.
- Configure Vite for both the Capacitor WebView and the GitHub Pages project path.
- Keep browser access useful offline. The GitHub Pages build is static hosting, not a backend or synchronization service.

## Requirements established

### Weekly schedule and theme

- Week theme alternates between BLUE and RED automatically, switching every Monday.
- The reference week December 14–20, 2026 is BLUE.
- BLUE week wake-up time is 07:20; RED week wake-up time is 08:20.
- Wake-up alarms are handled outside JANDay. JANDay does not display wake-up activity, or any schedule content, before 08:00.
- The automatically selected week must be reproducible across app restarts.
- BLUE weeks use blue accents; RED weeks use red accents.

### Daily habits and routines

- Water: four bottle indicators, each representing 500 ml; one daily goal of 2 litres; one-tap tracking, daily reset, and historical tracking.
- Core workout: Monday, Wednesday, and Friday; short home workout with completion tracking. Lunch and workout can happen at any time in the afternoon; do not impose a fixed time or ordering between them.
- Walking: 20 minutes daily with completion tracking.
- Movement: configurable reminders to get up and move only inside scheduled Work blocks, never inside the team meeting block. Reminder timing follows the schedule independently of the work timer's state. The reminder interval is configurable.
- Coffee: morning coffee takes approximately 30 minutes; the user works while drinking it. Do not force a breakfast routine.
- Sleep reminders are out of scope for the initial product.

### Work duration timer

- Daily target: eight hours of actual work. The work timer is a stopwatch that accumulates work time during the day; its state does not determine whether a scheduled Work block is active.
- Allow only one work session at a time. It should behave like a typical Android stopwatch.
- Support starting, pausing, resuming, and finishing work; show live elapsed time, remaining time to target, and estimated finish time.
- Persist timer state and daily work history. Work time must survive app restarts and device reboots without losing recorded time.
- Do not depend on a continuously running background timer. Derive elapsed time from persisted timestamps.
- Use Android's monotonic elapsed-time clock to measure active work so wall-clock edits and time-zone changes do not alter accrued duration. Persist the accrued duration and running/paused state; use wall-clock timestamps for history and date attribution, not as the live elapsed-time source.
- Preserve session state across process death and reboot. After reboot, restore the persisted accrued duration and session state, then establish a new monotonic anchor. Use persisted checkpoints to bridge recovery only when elapsed time can be established; if clock changes make downtime ambiguous, preserve the last known accrued total and do not silently add or remove time.
- Lunch, workouts, and breaks do not count as work time.

### Team meeting

- A recurring team meeting occurs every workday at 11:30.
- Its duration is configurable.

### Alarms and notifications

- Reminders should behave like alarms: sound and vibration, snooze, and dismiss controls.
- Alarm times are configurable, and each alarm can be enabled or disabled individually.
- Reschedule alarms after device reboot. Handle exact-alarm access, notification permissions, and Android platform restrictions.
- A persistent notification alone does not satisfy alarm-clock-style behavior.
- Prefer Android's built-in AlarmManager and notification APIs; no separate alarm library is selected. Follow Android's recommended exact-alarm permission checks and request flow. If exact-alarm access is unavailable, clearly explain the limitation and use a platform-supported fallback only where it meets the reminder's timing requirement. Handle notification permission through Android's standard permission flow. Use notification channels for sound/vibration and respect user changes in system settings.
- Implement snooze and dismiss as explicit alarm actions; AlarmManager does not define the product's snooze duration. Choose a familiar default during UI planning without adding unnecessary alarm abstractions or dependencies.

### Android widget

The home-screen widget shows only the current day's schedule. Tapping the widget opens JANDay. Use Jetpack Glance if compatible with the chosen architecture.

### Day schedule and navigation

- The day schedule framework runs from 08:00 to 20:00 in both BLUE and RED weeks.
- Show only the current day; do not provide navigation to other days or a multi-day/weekly schedule view.
- The initial user-editable day schedule is blank. In edit mode, the user selects an activity/time block such as work or workout, then taps a time slot to add it there.
- User block edits and schedule placements apply to each day in that week, not only the day currently displayed. Keep the matching schedule for future weeks of the same theme as specified below.
- The recurring team meeting at 11:30 appears on every Monday–Friday schedule, including otherwise blank workdays.
- The user can customize activity block names and durations. These edits persist for that week theme and apply again in future weeks of the same color until edited again. For example, a one-hour Walk block configured in a BLUE week remains a one-hour Walk block in later BLUE weeks.
- The meeting duration is configurable, as established above.
- Settings lets the user create named time blocks with a duration for either the BLUE or RED template. Created blocks appear in the Home editor for placement. Workout blocks use the internal `workout` type and walking blocks use `cardio`. All other blocks use `general`, including previously saved blocks. Names matching “Workout”, “Core workout”, “Walk”, or “Walking” identify new blocks of these types, ignoring case and surrounding spaces. Existing workout and cardio blocks retain their type when renamed. The interface does not display block types.
- Edit the fixed meeting's name and duration from the Home schedule editor. Its weekday recurrence and 11:30 start remain fixed.
- The initial navigation is Home and Settings, with Home as the primary dashboard. Calendar and Statistics are outside the initial scope.

### Hosting

Deploy the web version through GitHub Actions to GitHub Pages. Do not expose personal information or routine history in the public repository.

### Data export

- Provide a user-initiated local export of personal JANDay data as a JSON file.
- JSON is the selected format because schedules, settings, and history are related structured data that should retain their shape; CSV is better suited to flat tabular data.
- Keep export on the user's device or use the platform's local save/share flow. Do not upload exported data to JANDay, GitHub Pages, or another service.

## Dashboard scope proposal for review

Home should be the first user-facing surface and the primary daily overview. Proposed content, grounded in the requirements, is:

- Current date and BLUE/RED week identity, with the corresponding accent theme.
- The current day's schedule within the 08:00–20:00 framework, initially blank for user-created activity blocks, plus the recurring 11:30 meeting on workdays. Show one day at a time.
- Water progress using the four 500 ml bottle indicators and one-tap additions toward the 2 litre daily goal.
- Work timer controls (start, pause, resume, finish) and live elapsed time, remaining time, and estimated finish when meaningful.
- Make the next scheduled activity clear within the daily schedule.
- Minimal navigation between Home and Settings, with Home primary.

Edit mode should show available activity blocks outside the schedule and the scheduled blocks inside it. Tap an available outside block, then tap a time slot to add it. Tap a scheduled inside block to select it; tap a destination time slot to move it, or tap the selected inside block again to remove it. Resizing follows the block's duration, and blocks cannot overlap. Names, durations, and placements apply across each day in the week and persist in the template for the corresponding week theme. The app displays the current day only and has no day navigation. Movement reminders should be configured through Settings; the requirements do not define fixed working-hour start/end times. Sleep reminders are out of scope. Coffee may appear as a routine/activity, with work time counting while the user works, but its schedule and timer interaction need clarification. Dashboard ordering, layout, and which secondary summaries fit the first screen remain design choices for the dashboard implementation proposal.

## Dashboard MVP

Dear Diary appears below the work timer as a single local note. Edits are saved automatically and remain until the user changes or resets them. The note is included in JSON export and import.

The Home dashboard and Settings now provide the daily schedule editor, time block creation, automatic week theme, water tracking, work stopwatch, and local JSON export. Home does not display a Daily habits card. Movement reminder settings have their own section. Android uses a Capacitor bridge to SQLite and the device's monotonic clock. Browser data uses IndexedDB and remains separate from Android data.

The MVP uses 30-minute placement slots. Default blocks are Work (60 minutes), Core workout (30 minutes), and Walk (20 minutes). Coffee and Lunch can be created manually in Settings. The meeting starts with an editable 30-minute duration. These are starting values for the interface and do not impose fixed activity times.

The work stopwatch uses monotonic time within a device boot. Across a reboot or browser reload, recovery uses the saved wall-clock checkpoint when the monotonic clock has changed. A backward clock change is clamped to zero elapsed time. A clock change while the device is off can make the recovered interval inaccurate.

Android alarm delivery and the Glance widget remain separate implementation milestones. Settings stores the movement interval for that integration.

## Architecture and next milestones

The MVP keeps the shared rules in `src/domain.ts`, storage access in `src/storage.ts`, and the interface in `src/main.ts` and `src/style.css`. The Android `DayDataPlugin` provides SQLite storage, clock samples, and local document export. Further separation into feature modules can follow as the application grows.

The following structure is a possible direction for later milestones:

```text
src/
  app/                 # UI composition and navigation
  features/            # home, settings, habits, work timer, schedule editing
  domain/              # shared browser-safe product rules and types
  data/                # repository interface and browser-local adapter
  native/              # narrow typed Capacitor bridge client
  styles/              # theme tokens and responsive styles
android/app/src/main/java/.../
  MainActivity.kt
  bridge/              # Capacitor plugin/API implementation
  data/                # SQLite repository and migrations
  alarms/              # AlarmManager scheduling and reboot rescheduling
  notifications/        # sound, vibration, snooze, dismissal, permission flow
  widget/               # Glance UI and local widget state
```

This is a proposed organization, not a requirement to create every directory upfront. Prefer cohesive feature modules and add files as approved behavior is implemented.

Use the same browser-safe TypeScript domain rules for the web and Android WebView. On Android, a narrow Capacitor API should expose local SQLite-backed operations and platform services; Kotlin should own Android storage and platform scheduling/rendering, not a second copy of product calculations. In a browser/GitHub Pages build, use IndexedDB for the local persistence adapter implementing the same repository contract. IndexedDB is appropriate for structured, indexed browser-local data. Version the schema and migrate it deliberately; put related writes in read/write transactions and handle transaction/database errors. Write state as the user makes changes rather than relying on page-unload handlers. Handle quota and storage failures without losing in-memory state. Browser storage is best-effort by default and may be cleared by the browser or user; request persistent storage through `navigator.storage.persist()` when available, but handle denial and do not promise indefinite retention. These recommendations follow [MDN's IndexedDB guidance](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB), [storage quota and eviction guidance](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), and [`StorageManager.persist()` documentation](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist). Browser data is local to that browser origin and does not synchronize with Android. Alarm and widget capabilities are Android-only. For alarms and the widget, pass the required persisted state or computed schedule through the bridge so native code can survive process death and reboot without duplicating product rules.

The dashboard, alternating theme, local persistence, habits, and work timer form the first milestone. Next, add Android alarms with reboot and permission handling, then the Glance widget. Finish with GitHub Pages deployment and documentation. Keep each milestone focused.

## Decisions confirmed

- Water has one daily goal: 2 litres. The four indicators each represent 500 ml. There is no separate 1.5 litre minimum target.
- The base BLUE/RED schedule continues alternating every Monday from the reference week, December 14–20, 2026 = BLUE.
- Use the user's device time zone when it is available.
- Workdays are Monday through Friday. If a work session crosses midnight, attribute the session to the date on which it started.
- Measure a running work session with monotonic elapsed time so system clock and time-zone changes do not alter accrued work time. Persist state and accumulated duration so restarts and reboot recovery do not lose already recorded work. Across a reboot, reconcile using persisted checkpoints when possible; when a clock correction makes downtime ambiguous, keep the last known total and do not guess.

## Unresolved decisions and technical risks

Resolve these before implementing dependent behavior; retain flexibility where the user has not specified a choice:

1. Work timer: only one session may be active, and it follows typical Android stopwatch behavior. Sessions are attributed to their start date. The policy above preserves accrued time and avoids silently counting ambiguous downtime across a reboot or clock correction.
2. Schedule editing details: user block names, durations, and placements apply across each day in the week and persist by week theme. Available blocks outside the schedule are added by tapping the block and then a time slot. Tap a scheduled block to select it; tap a destination slot to move it, double-tap a scheduled block to remove it, or tap the top template section to return it. Resizing is relative to the block's duration, and blocks may not overlap. Lunch and workout are flexible and may happen any time in the afternoon; no fixed time or order is set. Walking has no specified time. Coffee is a morning activity of approximately 30 minutes, but no exact start time is set.
3. Movement reminders: no fixed working-hour start/end times will be defined. The reminder interval is configurable, and reminders occur only in scheduled Work blocks, not the team meeting block. Reminder timing follows the schedule independently of the work timer's state. How to identify Work blocks now that they use `general` remains open for the alarm milestone.
4. Alarm behavior: use Android's standard AlarmManager and notification-channel solutions. Check exact-alarm access before scheduling and follow the standard permission request/grant flow; degrade gracefully and communicate limitations if access is denied. Request notification permission in context and explain the effect of denial. Let users manage sound/vibration through notification-channel settings. Exact default snooze duration and repeat rules are not specified; choose a familiar simple default during implementation planning. See [Android's alarm scheduling guidance](https://developer.android.com/develop/background-work/services/alarms), [exact-alarm access guidance](https://developer.android.com/about/versions/14/changes/schedule-exact-alarms), and [notification permission guidance](https://developer.android.com/develop/ui/compose/notifications/notification-permission).
5. Widget: the content and tap-to-open action are established; refresh/update expectations are not specified.
6. Browser persistence: IndexedDB is the selected browser-local adapter, with storage limits and eviction handled as specified above. Browser data remains separate from Android SQLite; export follows the local JSON requirement above.
7. Visual details beyond blue/red alternating accents, colorful style, touch-friendly controls, and minimal navigation remain open to design.

## Backlog

- Consider a Settings control for manually overriding the calculated BLUE/RED week. This is outside the initial implementation scope; the normal alternating schedule remains authoritative for the initial release.

Android alarms are subject to OS permissions and scheduling restrictions, so exact timing and reboot recovery must be verified on supported Android versions. A static GitHub Pages site cannot share Android's SQLite database or native alarms; browser-local persistence and clearly limited browser capabilities are required. Personal data must never be committed to the public repository.

## Product and implementation boundaries

- Do not add a backend, accounts, subscriptions, cloud synchronization, analytics, or third-party tracking.
- Sleep reminders are outside the initial product scope.
- Calendar and Statistics are outside the initial product scope.
- Do not invent unspecified routine times, targets, scheduling rules, completion semantics, reminder defaults, or statistics.
- Keep personal routine data local. Do not include personal data, routine history, or local databases in the public repository.
- Resolve open decisions in this document before implementing behavior that depends on them.
- Keep implementation focused on the approved incremental scope.

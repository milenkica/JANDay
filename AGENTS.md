# Development Guidelines

## Before changing code

- Read `PROJECT_SPEC.md` and follow its documented decisions and open questions.
- Keep changes scoped to the approved milestone. Do not invent product behavior to fill requirements gaps; record the question for resolution.
- Prefer the smallest design and dependency set that meets an established requirement.
- Do not add application features until the architecture and requirements have been reviewed.

## Architecture boundaries

- Keep the Vite/TypeScript web UI independent of Android APIs. Access native capabilities through a narrow Capacitor plugin interface.
- Put Android-only behavior in Kotlin under the Android platform project. Keep alarms, notification permission handling, reboot/time changes, and Glance code out of the web UI.
- Keep persistence access behind a small data boundary. Avoid duplicating business rules between TypeScript and Kotlin; document which side owns each rule before implementing it.
- Do not introduce a backend, account system, sync layer, or broad framework without an approved requirement.
- Keep the GitHub Pages build configured for a project-site base path and test relative asset/navigation behavior when a build is requested.

## Dependencies and platform behavior

- Prefer platform APIs and existing project dependencies over new packages.
- Add dependencies only when they solve a specific requirement; record their purpose and any Android/browser limitations.
- Treat alarms, exact-alarm access, notification permission, Doze behavior, reboot recovery, and time-zone changes as Android lifecycle/platform concerns.
- Make platform capability differences explicit. Do not silently claim parity for browser builds where native alarms, notifications, or widgets are unavailable.
- Keep local data access offline-capable. Do not transmit personal routine data unless a future requirement explicitly calls for it.

## Code and repository hygiene

- Use TypeScript types and Kotlin nullability deliberately; avoid untyped escape hatches and unexplained suppression.
- Keep modules cohesive and names straightforward. Avoid generic frameworks, speculative abstractions, and premature plugin layers.
- Keep secrets, signing keys, generated builds, local databases, and machine-specific settings out of version control.
- Update the relevant project documentation when an approved architectural or product decision changes.
- Do not commit, push, publish, or deploy unless that action is requested.

## Verification

- Run only the checks requested for the current task or explicitly required by repository instructions.
- When checks are run, report the exact commands and outcomes. Do not claim a check passed if it was not run.

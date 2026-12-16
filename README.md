# JANDay

Personal daily routine, habit, and work tracker.

## Project structure

- `src/` — Vite and TypeScript web application shell.
- `android/` — Capacitor Android project, with the native entry point in Kotlin.
- `PROJECT_SPEC.md` — established product requirements and decisions still to make.
- `AGENTS.md` — development guidelines.

## Web development

```sh
npm ci
npm run dev
```

Build the static web app with `npm run build`. GitHub Pages deployment runs from pushes to `main` through `.github/workflows/deploy.yml`; set the repository's Pages source to **GitHub Actions** in its settings.

## Android development

Install Android Studio with a compatible JDK and Android SDK, then open the native project with:

```sh
npm run cap:sync
npm run android:open
```

Capacitor's Android project uses application ID `com.milenkica.janday`. Android alarms, notifications, storage, and the widget are not implemented yet.

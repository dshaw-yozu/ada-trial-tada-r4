# Starter app

A one-page React app in TypeScript, built with Vite, with unit tests in Vitest and browser tests in Playwright.

## On a laptop

You need Node 24.

```bash
npm ci
npm run dev
```

The app is then at http://localhost:5173.

## Tests

```bash
npm test
npx playwright install chromium firefox webkit
npm run test:browser
```

- Unit tests live in `test/unit/`, and browser tests in `test/e2e/`.
- `test/coverage/` holds the tests Ada's QA runner keeps. `npm run test:browser` doesn't run them: they run against Ada's QA environment.

## How Ada runs it

- `ada/environment/up`, `seed` and `down` start, seed and stop the app for Ada's QA environments, with Docker Compose (`compose.yml`).
- `.github/workflows/ci.yml` checks every pull request and every push to `main`, and reports the coverage of a pull request's changed lines as the commit status `coverage/patch`.

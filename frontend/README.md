# Fairshare frontend

Next.js 15 app. Dev server: [http://localhost:3000](http://localhost:3000).

**From repo root:** `task frontend:install`, `task frontend:dev`, `task frontend:build`, `task frontend:lint`.

**From this directory:** `task install`, `task dev`, `task build`, `task lint`.

Set `NEXT_PUBLIC_API_URL` to the API base **including `/api`** if not on `http://localhost:8000/api` (see root `docker-compose.yml`).

## UI map

| Route / area | Role |
| --- | --- |
| `/` | Login, register (username + password rules), guest mode |
| `/privacy` | Privacy policy |
| `/dashboard` | Groups, friends, activity feed; **New expense** + **New group** |
| `/groups/[id]` | Expenses, members (balances, remove, add via lookup), simplifier |
| `/friends/[id]` | Overall + per-group/direct balance breakdown, settle |
| `/settings` | Language, **currency dropdown**, **timezone (auto)**, username, UPI ID, theme, export |
| `/activity` | Global audit log |

Group URLs use **`/groups/{uuid}`**, not name slugs.

## Key libraries

- Balances: `src/lib/groupBalance.ts` (multi-currency labels)
- Activity rendering: `src/lib/activitySummaryRender.tsx`
- Expense entry: `ExpenseModal`, `NewExpenseTargetModal` (dashboard picker)
- Offline banner: `FairshareShell.tsx` + `ApiError` in `src/lib/api.ts`


If the browser shows 404 for `main-app.js` or other `/_next/static/...` files, stop the dev server and run `task clean` (or `task dev:fresh`) in this directory — stale `.next` webpack cache after a long session or interrupted compile.

**Tests:** `npm run test` or `task test` — Vitest unit tests in `src/**/*.test.ts`.

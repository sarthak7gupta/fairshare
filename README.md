# FairShare

[Open FairShare](https://fairshare-roan-seven.vercel.app) to split group expenses, track balances in multiple currencies and simplify repayments. Try guest mode for local data or create an account to sync across devices.

## Web application

- [Next.js frontend](frontend/) for groups, expenses, activity, payments and guest mode.
- [FastAPI backend](backend/) for authentication, persistence, synchronization and settlements.
- [Shared TypeScript library](packages/core/) for currency formatting, balances and debt simplification.

## Local development

Install Python 3.14, uv, Node.js 22 or later, npm and [Task](https://taskfile.dev/). From the repository root, run the following commands in the same shell.

```sh
export SECRET_KEY="$(openssl rand -hex 32)"
task install
task dev
```

Open [localhost:3000](http://localhost:3000). The API listens on port 8000 and uses a local SQLite database by default. A new signing key invalidates existing sessions. Keep a stable private key for persistent environments.

Run `task test` for the backend and frontend suites and `task frontend:build` for the production web build.

## Hosting

The frontend uses the `frontend` root directory on Vercel and needs access to `packages/core`. Set `NEXT_PUBLIC_API_URL` to the HTTPS API origin including `/api`. Git builds for main are disabled in the frontend configuration.

The API runs from the backend Dockerfile on Render. Set the database URL and signing key through the host's secret settings. See the [database configuration](backend/README.md) for PostgreSQL and TLS details.

# Fairshare backend

Set `SECRET_KEY` before starting the API. Local development defaults to SQLite.
Startup initializes the schema without adding sample accounts.

## Production database configuration

Set `DATABASE_URL` as a secret on the Render `fairshare-backend` service. Use the
Neon **direct** connection because the backend manages its own connection pool
and initializes the schema at startup:

```text
postgresql://ROLE:PASSWORD@DIRECT_NEON_HOST/fairshare?ssl=verify-full
```

The settings layer selects SQLAlchemy's installed `asyncpg` driver automatically.
For this driver, use `ssl=verify-full` instead of libpq's `sslmode` and omit
`channel_binding` (unsupported by asyncpg). Certificate and hostname verification
remain enabled. Set `PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt` on
Render so asyncpg can find the container's trusted CA bundle (`/etc/ssl/cert.pem`
on macOS). Never commit a real connection string.

`render.yaml` declares `DATABASE_URL` with `sync: false`. For an existing service,
set the secret explicitly in Render; a Blueprint sync will not update it.

The Vercel frontend uses `NEXT_PUBLIC_API_URL`, pointing to the backend's `/api`
URL. It does not connect to Postgres and must not receive database credentials.
A database-only migration keeps the API URL unchanged.

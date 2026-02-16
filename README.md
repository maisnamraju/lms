# LMS — Corporate Training Learning Management System

A learning management system for internal corporate training, built with **Next.js 15**, **Payload CMS v3**, and **PostgreSQL**. It provides course management, compliance tracking, and a learner portal with an admin panel for instructors and managers.

## Tech stack

- **Next.js 15** (App Router)
- **Payload CMS v3** (admin + API)
- **PostgreSQL** (via Payload Postgres adapter)
- **Tailwind CSS**
- **TypeScript**
- **S3-compatible storage** (e.g. Garage) for media uploads
- **Vitest** for tests

## Prerequisites

- **Node.js** 18+
- **pnpm** (recommended) or npm/yarn
- **Docker** and **Docker Compose** (for PostgreSQL and optional S3-compatible storage)

## Quick start

### 1. Clone and install

```bash
git clone git@github.com:maisnamraju/lms.git
cd lms
pnpm install
```

### 2. Environment

Copy the example env file and set your values:

```bash
cp .env.example .env
```

Edit `.env` with at least:

```env
DATABASE_URL=postgresql://lms:lms@localhost:5433/lms
PAYLOAD_SECRET=your-secret-key-at-least-32-characters
SEED_DB=false
```

### 3. Start PostgreSQL (and optional S3)

Start the stack defined in `docker-compose.yml` (PostgreSQL on port **5433**; Garage for S3 on port **3900**):

```bash
docker compose up -d
```

For **media uploads** (S3), ensure the `lms-media` bucket exists in Garage and set in `.env`:

```env
S3_BUCKET=lms-media
S3_ACCESS_KEY=your-garage-access-key
S3_SECRET_KEY=your-garage-secret-key
S3_REGION=garage
S3_ENDPOINT=http://localhost:3900
```

If you skip S3, the app still runs; media storage will need to be configured or disabled in `src/payload.config.ts`.

### 4. Run the app

**Development:**

```bash
pnpm dev
```

- App: [http://localhost:3000](http://localhost:3000)
- Admin: [http://localhost:3000/admin](http://localhost:3000/admin) (create the first user when prompted)

**Fresh database + seed:**

```bash
pnpm run db:fresh
```

This starts Docker, runs the app with `SEED_DB=true` so seed data is loaded on init.

**Seed an existing DB (with app not running):**

```bash
SEED_DB=true pnpm exec payload run src/seed.ts
```

Or run the seed script via Payload’s run (see `package.json`).

### 5. Build and run in production

```bash
pnpm build
pnpm start
```

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start Next.js dev server |
| `pnpm build` | Build for production |
| `pnpm start` | Start production server |
| `pnpm lint` | Run ESLint |
| `pnpm run db:fresh` | Start Docker + dev with fresh DB and seed |
| `pnpm run seed` | Seed the database (see `package.json`) |
| `pnpm test` | Run Vitest (uses a temporary DB when `PAYLOAD_DROP_DATABASE=true`) |
| `pnpm run test:run` | Run Vitest once (CI-style) |
| `pnpm run generate:types` | Regenerate Payload types |

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string (e.g. `postgresql://lms:lms@localhost:5433/lms`) |
| `PAYLOAD_SECRET` | Yes | Secret for Payload (min 32 characters) |
| `SEED_DB` | No | Set to `true` to run seed on app init (default: `false`) |
| `S3_BUCKET` | No | S3 bucket name (default: `lms-media`) |
| `S3_ACCESS_KEY` | No | S3/Garage access key |
| `S3_SECRET_KEY` | No | S3/Garage secret key |
| `S3_REGION` | No | S3 region (default: `garage`) |
| `S3_ENDPOINT` | No | S3 endpoint (default: `http://localhost:3900`) |

## Docker services

- **PostgreSQL**: port `5433` → container `5432`, database `lms`, user/password `lms`.
- **Garage** (S3): API on `3900`, web on `3902`, admin API on `3903`. Use `garage.toml` in the repo for config; create the bucket and keys via Garage’s admin or API.

## Project structure (high level)

- `src/app/` — Next.js App Router (guest and learner routes)
- `src/collections/` — Payload collections (Users, Courses, Lessons, Enrollments, etc.)
- `src/components/` — React components
- `src/hooks/` — React hooks (e.g. progress calculation)
- `src/payload.config.ts` — Payload CMS config
- `src/seed.ts` — Database seed script
- `docker-compose.yml` — PostgreSQL + Garage
- `garage.toml` — Garage server config

## License

Private. All rights reserved.

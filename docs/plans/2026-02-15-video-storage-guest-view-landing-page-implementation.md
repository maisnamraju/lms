# Video Storage, Guest View & Landing Page Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add Garage (S3-compatible) video storage, a public guest experience for browsing courses, and a minimal/elegant landing page.

**Architecture:** Garage runs alongside Postgres in Docker. `@payloadcms/storage-s3` handles all media uploads to Garage. A new `(guest)` route group serves public pages (landing, course catalog, course detail, request access form). The existing `(learner)` dashboard moves to `/dashboard`. A new `AccessRequests` collection stores access request form submissions.

**Tech Stack:** Garage (S3-compatible storage), `@payloadcms/storage-s3`, Tailwind CSS v4, Next.js 15 App Router, Payload CMS 3.x

---

## Task 1: Add Garage to Docker Compose

**Files:**
- Modify: `docker-compose.yml`
- Modify: `.env`

**Context:** Garage is an S3-compatible distributed storage system. We need a single-node instance for local dev. The existing `docker-compose.yml` has a Postgres service on port 5433.

**Step 1: Add Garage service to docker-compose.yml**

Add a `garage` service below the `postgres` service. Garage needs a config file mounted, S3 API on port 3900, and admin API on port 3903.

```yaml
  garage:
    image: dxflrs/garage:v1.0.1
    container_name: lms-garage
    restart: unless-stopped
    ports:
      - '3900:3900'   # S3 API
      - '3902:3902'   # Web / admin
      - '3903:3903'   # Admin API
    volumes:
      - garage-data:/var/lib/garage/data
      - garage-meta:/var/lib/garage/meta
      - ./garage.toml:/etc/garage.toml
```

Add `garage-data` and `garage-meta` to the `volumes:` section at bottom.

**Step 2: Create `garage.toml` config file**

Create file `garage.toml` in the project root:

```toml
metadata_dir = "/var/lib/garage/meta"
data_dir = "/var/lib/garage/data"
db_engine = "sqlite"

replication_factor = 1

[s3_api]
s3_region = "garage"
api_bind_addr = "[::]:3900"
root_domain = ".s3.garage.localhost"

[s3_web]
bind_addr = "[::]:3902"
root_domain = ".web.garage.localhost"
index = "index.html"

[admin]
api_bind_addr = "[::]:3903"
admin_token = "s3cr3t_admin_t0k3n"
```

**Step 3: Create a setup script for Garage bucket and API key**

Create file `scripts/setup-garage.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail

ADMIN_URL="http://localhost:3903"
ADMIN_TOKEN="s3cr3t_admin_t0k3n"
HEADER="Authorization: Bearer $ADMIN_TOKEN"

echo "⏳ Waiting for Garage admin API..."
until curl -sf -H "$HEADER" "$ADMIN_URL/v0/health" > /dev/null 2>&1; do
  sleep 1
done
echo "✅ Garage is ready"

# Get or configure node layout
NODE_ID=$(curl -sf -H "$HEADER" "$ADMIN_URL/v0/status" | python3 -c "import sys,json; print(json.load(sys.stdin)['node'])" | cut -c1-16)
echo "📍 Node ID: $NODE_ID"

# Assign layout (zone=dc1, capacity=1G)
curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v0/layout" \
  -d "[{\"id\":\"$NODE_ID\",\"zone\":\"dc1\",\"capacity\":1073741824}]" > /dev/null

# Apply layout
LAYOUT_VERSION=$(curl -sf -H "$HEADER" "$ADMIN_URL/v0/layout" | python3 -c "import sys,json; print(json.load(sys.stdin)['version']+1)")
curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v0/layout/apply" \
  -d "{\"version\":$LAYOUT_VERSION}" > /dev/null
echo "✅ Layout applied"

# Create API key
KEY_JSON=$(curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v0/key" \
  -d '{"name":"lms-app"}')
ACCESS_KEY=$(echo "$KEY_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['accessKeyId'])")
SECRET_KEY=$(echo "$KEY_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['secretAccessKey'])")
echo "🔑 Access Key: $ACCESS_KEY"
echo "🔑 Secret Key: $SECRET_KEY"

# Create bucket
curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v0/bucket" \
  -d '{"globalAliases":["lms-media"]}' > /dev/null 2>&1 || true

# Get bucket ID
BUCKET_ID=$(curl -sf -H "$HEADER" "$ADMIN_URL/v0/bucket?globalAlias=lms-media" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

# Allow key to access bucket
curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v0/bucket/allow" \
  -d "{\"bucketId\":\"$BUCKET_ID\",\"accessKeyId\":\"$ACCESS_KEY\",\"permissions\":{\"read\":true,\"write\":true,\"owner\":true}}" > /dev/null
echo "✅ Bucket 'lms-media' created and key authorized"

echo ""
echo "Add these to your .env file:"
echo "S3_ENDPOINT=http://localhost:3900"
echo "S3_REGION=garage"
echo "S3_BUCKET=lms-media"
echo "S3_ACCESS_KEY=$ACCESS_KEY"
echo "S3_SECRET_KEY=$SECRET_KEY"
```

**Step 4: Add S3 env vars to `.env`**

Add placeholder vars (will be filled by setup script):

```
S3_ENDPOINT=http://localhost:3900
S3_REGION=garage
S3_BUCKET=lms-media
S3_ACCESS_KEY=
S3_SECRET_KEY=
```

**Step 5: Start Garage and run setup**

Run: `docker compose up -d garage`
Run: `chmod +x scripts/setup-garage.sh && ./scripts/setup-garage.sh`

Copy the output keys into `.env`.

**Step 6: Commit**

```bash
git add docker-compose.yml garage.toml scripts/setup-garage.sh .env
git commit -m "feat: add Garage S3-compatible storage to Docker Compose"
```

---

## Task 2: Install and Configure `@payloadcms/storage-s3`

**Files:**
- Modify: `package.json` (via pnpm add)
- Modify: `src/payload.config.ts`

**Context:** `@payloadcms/storage-s3` is Payload's official S3 adapter. It replaces local file storage for specified collections with S3. Garage is S3-compatible, so we point it at our Garage endpoint.

**Step 1: Install the package**

Run: `pnpm add @payloadcms/storage-s3`

**Step 2: Add the S3 plugin to `payload.config.ts`**

Add import at top:
```typescript
import { s3Storage } from '@payloadcms/storage-s3'
```

Replace the empty `plugins: []` with:
```typescript
  plugins: [
    s3Storage({
      collections: {
        media: true,
      },
      bucket: process.env.S3_BUCKET || 'lms-media',
      config: {
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY || '',
          secretAccessKey: process.env.S3_SECRET_KEY || '',
        },
        region: process.env.S3_REGION || 'garage',
        endpoint: process.env.S3_ENDPOINT || 'http://localhost:3900',
        forcePathStyle: true,
      },
    }),
  ],
```

Note: `forcePathStyle: true` is required for Garage (and MinIO, and most S3-compatible stores).

**Step 3: Verify it works**

Run: `pnpm dev`

Go to http://localhost:3000/admin, navigate to Media, upload a test image. Confirm it uploads without error. The URL should point to the Garage endpoint.

**Step 4: Commit**

```bash
git add src/payload.config.ts package.json pnpm-lock.yaml
git commit -m "feat: configure @payloadcms/storage-s3 for Garage"
```

---

## Task 3: Update Access Control for Public Course Browsing

**Files:**
- Modify: `src/collections/Courses.ts`
- Modify: `src/collections/Modules.ts`
- Modify: `src/collections/Lessons.ts`

**Context:** Currently Courses, Modules, and Lessons require authentication to read. For the guest view, we need public read access to published courses and their structure. Courses use Payload's draft system — only `_status: 'published'` should be visible publicly.

**Step 1: Update Courses read access**

In `src/collections/Courses.ts`, change:
```typescript
read: isAuthenticated,
```
to:
```typescript
read: () => true,
```

Since Courses has `versions: { drafts: true }`, Payload automatically filters out drafts for unauthenticated requests. Only published courses are visible to anonymous users.

**Step 2: Update Modules read access**

In `src/collections/Modules.ts`, change:
```typescript
read: isAuthenticated,
```
to:
```typescript
read: () => true,
```

**Step 3: Update Lessons read access**

In `src/collections/Lessons.ts`, change:
```typescript
read: isAuthenticated,
```
to:
```typescript
read: () => true,
```

**Step 4: Run existing tests to make sure nothing breaks**

Run: `pnpm test:run`

Expected: All 21 tests pass. The test config uses `overrideAccess: true` for most operations so access changes shouldn't break tests.

**Step 5: Commit**

```bash
git add src/collections/Courses.ts src/collections/Modules.ts src/collections/Lessons.ts
git commit -m "feat: make courses, modules, lessons publicly readable"
```

---

## Task 4: Create AccessRequests Collection

**Files:**
- Create: `src/collections/AccessRequests.ts`
- Modify: `src/payload.config.ts`

**Context:** Guests can request access to the platform. This collection stores those requests for admin review.

**Step 1: Create the collection**

Create `src/collections/AccessRequests.ts`:

```typescript
import type { CollectionConfig } from 'payload'
import { isAdminOrTrainingManager } from '../access'

export const AccessRequests: CollectionConfig = {
  slug: 'access-requests',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'status', 'createdAt'],
    group: 'Admin',
  },
  access: {
    create: () => true,
    read: isAdminOrTrainingManager,
    update: isAdminOrTrainingManager,
    delete: isAdminOrTrainingManager,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'email',
      type: 'email',
      required: true,
    },
    {
      name: 'department',
      type: 'text',
    },
    {
      name: 'reason',
      type: 'textarea',
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Rejected', value: 'rejected' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
  timestamps: true,
}
```

**Step 2: Register in payload.config.ts**

Add import:
```typescript
import { AccessRequests } from './collections/AccessRequests'
```

Add `AccessRequests` to the collections array:
```typescript
collections: [Users, Departments, Media, Courses, Modules, Lessons, Enrollments, LessonProgress, ComplianceAssignments, Certificates, AccessRequests],
```

**Step 3: Run the dev server to verify schema migration**

Run: `pnpm dev`

Check that Payload pulls the schema and the new collection appears in the admin panel under the "Admin" group.

**Step 4: Commit**

```bash
git add src/collections/AccessRequests.ts src/payload.config.ts
git commit -m "feat: add AccessRequests collection for guest registration"
```

---

## Task 5: Move Dashboard from `/` to `/dashboard`

**Files:**
- Create: `src/app/(learner)/dashboard/page.tsx`
- Delete: `src/app/(learner)/page.tsx`
- Modify: `src/app/(learner)/layout.tsx`

**Context:** The landing page needs to live at `/`. The learner dashboard currently lives at `src/app/(learner)/page.tsx` which resolves to `/`. We need to move it to `/dashboard` so the `(guest)` route group can own `/`.

**Step 1: Create the dashboard directory and move the page**

Create `src/app/(learner)/dashboard/page.tsx` with the exact contents of the current `src/app/(learner)/page.tsx`, but update the "Back to Dashboard" links in other pages to point to `/dashboard`.

The page content stays exactly the same — just moves to a new path.

**Step 2: Delete the old page**

Delete `src/app/(learner)/page.tsx`.

**Step 3: Update the learner layout**

In `src/app/(learner)/layout.tsx`:

1. Change the auth redirect from `redirect('/admin/login')` to `redirect('/')` (send unauthenticated users to the landing page).

2. Update the Dashboard nav link from `href="/"` to `href="/dashboard"`.

3. Remove `<html>` and `<body>` tags — these belong in the root layout or the `(guest)` layout. The learner layout should just render the header + main wrapper. (The `(guest)` layout will provide `<html>` and `<body>`.)

Updated layout:
```typescript
import React from 'react'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import './globals.css'

export const metadata = {
  title: 'Training Portal',
  description: 'Corporate Training LMS',
}

export default async function LearnerLayout({ children }: { children: React.ReactNode }) {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) {
    redirect('/')
  }

  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen">
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <Link href="/dashboard" className="text-xl font-semibold text-gray-900">Training Portal</Link>
              <nav className="flex items-center gap-4">
                <Link href="/dashboard" className="text-sm text-gray-600 hover:text-gray-900">Dashboard</Link>
                <Link href="/compliance" className="text-sm text-gray-600 hover:text-gray-900">Compliance</Link>
              </nav>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">{user.name}</span>
              <a href="/admin/logout" className="text-sm text-gray-500 hover:text-gray-700">Sign out</a>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-8">{children}</main>
      </body>
    </html>
  )
}
```

**Step 4: Update course page back link**

In `src/app/(learner)/courses/[courseId]/page.tsx`, change the "Back to Dashboard" link from `href="/"` to `href="/dashboard"`.

**Step 5: Verify**

Run: `pnpm dev`

Visit http://localhost:3000/dashboard — should show the dashboard (when logged in).
Visit http://localhost:3000/ — should NOT conflict with the learner route group (no page at `/` in `(learner)` anymore).

**Step 6: Commit**

```bash
git add src/app/(learner)/dashboard/page.tsx src/app/(learner)/layout.tsx src/app/(learner)/courses/
git rm src/app/(learner)/page.tsx
git commit -m "feat: move learner dashboard to /dashboard"
```

---

## Task 6: Create Guest Layout

**Files:**
- Create: `src/app/(guest)/layout.tsx`
- Create: `src/app/(guest)/globals.css`

**Context:** The guest layout wraps all public pages. It provides a minimal header with the company name, Login and Request Access buttons. No auth check needed. Uses the same Tailwind CSS setup.

**Step 1: Create the guest globals.css**

Create `src/app/(guest)/globals.css`:

```css
@import 'tailwindcss';
```

**Step 2: Create the guest layout**

Create `src/app/(guest)/layout.tsx`:

```typescript
import React from 'react'
import Link from 'next/link'
import './globals.css'

export const metadata = {
  title: 'Training Portal',
  description: 'Browse our corporate training courses',
}

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white min-h-screen text-gray-900 antialiased">
        <header className="border-b border-gray-100">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
            <Link href="/" className="text-lg font-medium tracking-tight">
              Training Portal
            </Link>
            <nav className="flex items-center gap-3">
              <Link
                href="/admin/login"
                className="text-sm text-gray-500 hover:text-gray-900 transition-colors"
              >
                Login
              </Link>
              <Link
                href="/request-access"
                className="text-sm px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
              >
                Request Access
              </Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="border-t border-gray-100 mt-auto">
          <div className="max-w-6xl mx-auto px-6 py-8 flex items-center justify-between text-sm text-gray-400">
            <span>Training Portal</span>
            <div className="flex items-center gap-4">
              <Link href="/admin/login" className="hover:text-gray-600 transition-colors">Login</Link>
              <Link href="/request-access" className="hover:text-gray-600 transition-colors">Request Access</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  )
}
```

**Step 3: Verify no route conflict**

Run: `pnpm dev`

There should be no route conflict at this point because there's no `page.tsx` in `(guest)` yet and we already removed `(learner)/page.tsx`.

**Step 4: Commit**

```bash
git add src/app/(guest)/layout.tsx src/app/(guest)/globals.css
git commit -m "feat: add guest layout with minimal navigation"
```

---

## Task 7: Create Landing Page

**Files:**
- Create: `src/app/(guest)/page.tsx`

**Context:** The landing page has two sections: a hero and a course catalog grid. Minimal & elegant style — generous whitespace, muted palette, one accent color. Fetches published courses via Payload Local API with `overrideAccess: true`.

**Step 1: Create the landing page**

Create `src/app/(guest)/page.tsx`:

```typescript
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Link from 'next/link'

const categoryLabels: Record<string, string> = {
  onboarding: 'Onboarding',
  compliance: 'Compliance',
  technical: 'Technical',
  leadership: 'Leadership',
  safety: 'Safety',
  other: 'Other',
}

export default async function LandingPage() {
  const payload = await getPayload({ config: configPromise })

  const courses = await payload.find({
    collection: 'courses',
    where: { _status: { equals: 'published' } },
    limit: 50,
    sort: '-createdAt',
    overrideAccess: true,
  })

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-gray-50 to-gray-100" />
        <div className="relative max-w-6xl mx-auto px-6 py-24 md:py-32">
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-gray-900 max-w-2xl">
            Grow your skills, advance your career
          </h1>
          <p className="mt-4 text-lg text-gray-500 max-w-xl">
            Browse our catalog of professional training courses. From compliance to technical skills, find what you need to succeed.
          </p>
          <div className="mt-8 flex items-center gap-3">
            <a
              href="#courses"
              className="px-6 py-3 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
            >
              Browse Courses
            </a>
            <Link
              href="/request-access"
              className="px-6 py-3 border border-gray-300 text-sm font-medium rounded-lg text-gray-700 hover:border-gray-400 transition-colors"
            >
              Request Access
            </Link>
          </div>
        </div>
      </section>

      {/* Course Catalog */}
      <section id="courses" className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="text-2xl font-semibold tracking-tight text-gray-900 mb-8">
          All Courses
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.docs.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.id}`}
              className="group block border border-gray-200 rounded-xl p-6 hover:border-gray-300 hover:shadow-sm transition-all"
            >
              {course.category && (
                <span className="inline-block text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                  {categoryLabels[course.category] || course.category}
                </span>
              )}
              <h3 className="text-lg font-medium text-gray-900 group-hover:text-gray-700 transition-colors">
                {course.title}
              </h3>
              {course.description && (
                <p className="mt-2 text-sm text-gray-500 line-clamp-2">
                  {course.description}
                </p>
              )}
              <div className="mt-4 flex items-center gap-4 text-xs text-gray-400">
                {course.estimatedDuration && (
                  <span>{course.estimatedDuration} min</span>
                )}
                <span className="text-gray-900 font-medium group-hover:underline">
                  View course →
                </span>
              </div>
            </Link>
          ))}
        </div>
        {courses.docs.length === 0 && (
          <p className="text-gray-400 text-center py-12">No courses available yet.</p>
        )}
      </section>
    </>
  )
}
```

**Step 2: Verify**

Run: `pnpm dev`

Visit http://localhost:3000/ — should show the landing page with hero and course cards. Should show 4 published courses (Leadership is draft, so excluded).

**Step 3: Commit**

```bash
git add src/app/(guest)/page.tsx
git commit -m "feat: add landing page with hero and course catalog"
```

---

## Task 8: Create Guest Course Detail Page

**Files:**
- Create: `src/app/(guest)/courses/[courseId]/page.tsx`

**Context:** This page shows a course's full outline (modules and lesson titles) plus a preview of the first video lesson if one exists. Unauthenticated visitors can see the structure but cannot access actual lesson content. Uses `overrideAccess: true` to fetch data.

**Step 1: Create the course detail page**

Create `src/app/(guest)/courses/[courseId]/page.tsx`:

```typescript
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { notFound } from 'next/navigation'
import Link from 'next/link'

const categoryLabels: Record<string, string> = {
  onboarding: 'Onboarding',
  compliance: 'Compliance',
  technical: 'Technical',
  leadership: 'Leadership',
  safety: 'Safety',
  other: 'Other',
}

type Props = { params: Promise<{ courseId: string }> }

export default async function GuestCoursePage({ params }: Props) {
  const { courseId } = await params
  const payload = await getPayload({ config: configPromise })

  let course
  try {
    course = await payload.findByID({
      collection: 'courses',
      id: courseId,
      depth: 0,
      overrideAccess: true,
    })
  } catch {
    notFound()
  }

  if (!course || course._status !== 'published') notFound()

  const modules = await payload.find({
    collection: 'modules',
    where: { course: { equals: courseId } },
    sort: 'order',
    limit: 100,
    overrideAccess: true,
  })

  const modulesWithLessons = await Promise.all(
    modules.docs.map(async (mod) => {
      const lessons = await payload.find({
        collection: 'lessons',
        where: { module: { equals: mod.id } },
        sort: 'order',
        limit: 100,
        depth: 1,
        overrideAccess: true,
      })
      return { ...mod, lessons: lessons.docs }
    }),
  )

  // Find first video lesson for preview
  const firstVideoLesson = modulesWithLessons
    .flatMap((m) => m.lessons)
    .find((l) => l.type === 'video' && l.video)

  const videoUrl =
    firstVideoLesson?.video && typeof firstVideoLesson.video === 'object'
      ? firstVideoLesson.video.url
      : null

  const totalLessons = modulesWithLessons.reduce((sum, m) => sum + m.lessons.length, 0)

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      <Link href="/" className="text-sm text-gray-400 hover:text-gray-600 transition-colors mb-6 block">
        ← Back to courses
      </Link>

      {course.category && (
        <span className="inline-block text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">
          {categoryLabels[course.category] || course.category}
        </span>
      )}

      <h1 className="text-3xl font-semibold tracking-tight text-gray-900 mb-3">
        {course.title}
      </h1>

      {course.description && (
        <p className="text-gray-500 text-lg mb-6 max-w-2xl">{course.description}</p>
      )}

      <div className="flex items-center gap-6 text-sm text-gray-400 mb-10">
        {course.estimatedDuration && <span>{course.estimatedDuration} min estimated</span>}
        <span>{modules.docs.length} modules</span>
        <span>{totalLessons} lessons</span>
      </div>

      {/* Video Preview */}
      {videoUrl && (
        <div className="mb-10">
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Preview</h2>
          <video
            controls
            className="w-full rounded-xl border border-gray-200"
            src={videoUrl}
          >
            Your browser does not support the video tag.
          </video>
        </div>
      )}

      {/* Course Outline */}
      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Course Outline</h2>
      <div className="space-y-4">
        {modulesWithLessons.map((mod) => (
          <div key={mod.id} className="border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
              <h3 className="font-medium text-gray-900">{mod.title}</h3>
            </div>
            <ul className="divide-y divide-gray-100">
              {mod.lessons.map((lesson: any) => (
                <li key={lesson.id} className="px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-gray-400 text-sm">
                      {lesson.type === 'video'
                        ? '▶'
                        : lesson.type === 'quiz'
                          ? '?'
                          : lesson.type === 'document'
                            ? '◻'
                            : '◻'}
                    </span>
                    <span className="text-sm text-gray-700">{lesson.title}</span>
                  </div>
                  {lesson.duration && (
                    <span className="text-xs text-gray-400">{lesson.duration} min</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="mt-12 text-center border border-gray-200 rounded-xl p-8">
        <p className="text-gray-500 mb-4">Want to enroll in this course?</p>
        <Link
          href="/request-access"
          className="inline-block px-6 py-3 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
        >
          Request Access
        </Link>
      </div>
    </div>
  )
}
```

**Step 2: Verify**

Run: `pnpm dev`

Visit http://localhost:3000/courses/1 (or whichever ID a published course has) — should show the course outline with modules and lessons.

**Step 3: Commit**

```bash
git add src/app/(guest)/courses/
git commit -m "feat: add guest course detail page with outline and preview"
```

---

## Task 9: Create Request Access Page

**Files:**
- Create: `src/app/(guest)/request-access/page.tsx`

**Context:** A simple form that submits to the Payload REST API to create an AccessRequest document. Clean, minimal design.

**Step 1: Create the request access page**

Create `src/app/(guest)/request-access/page.tsx`:

```typescript
'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function RequestAccessPage() {
  const [form, setForm] = useState({ name: '', email: '', department: '', reason: '' })
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setStatus('submitting')

    try {
      const res = await fetch('/api/access-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      if (!res.ok) throw new Error('Failed to submit')
      setStatus('success')
    } catch {
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center">
        <h1 className="text-2xl font-semibold text-gray-900 mb-3">Request Submitted</h1>
        <p className="text-gray-500 mb-6">
          We&apos;ve received your request. An administrator will review it and get back to you.
        </p>
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">
          ← Back to courses
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto px-6 py-16">
      <Link href="/" className="text-sm text-gray-400 hover:text-gray-600 transition-colors mb-8 block">
        ← Back to courses
      </Link>

      <h1 className="text-2xl font-semibold text-gray-900 mb-2">Request Access</h1>
      <p className="text-gray-500 mb-8">
        Fill out the form below and an administrator will review your request.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
            Full Name *
          </label>
          <input
            id="name"
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-shadow"
          />
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
            Email *
          </label>
          <input
            id="email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-shadow"
          />
        </div>

        <div>
          <label htmlFor="department" className="block text-sm font-medium text-gray-700 mb-1">
            Department
          </label>
          <input
            id="department"
            type="text"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-shadow"
            placeholder="Optional"
          />
        </div>

        <div>
          <label htmlFor="reason" className="block text-sm font-medium text-gray-700 mb-1">
            Why do you need access?
          </label>
          <textarea
            id="reason"
            rows={3}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-shadow resize-none"
            placeholder="Optional"
          />
        </div>

        {status === 'error' && (
          <p className="text-sm text-red-600">Something went wrong. Please try again.</p>
        )}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="w-full py-2.5 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 disabled:opacity-50 transition-colors"
        >
          {status === 'submitting' ? 'Submitting...' : 'Submit Request'}
        </button>
      </form>
    </div>
  )
}
```

**Step 2: Verify**

Run: `pnpm dev`

Visit http://localhost:3000/request-access — should show the form. Submit it. Check the Payload admin panel under "Access Requests" to confirm the document was created.

**Step 3: Commit**

```bash
git add src/app/(guest)/request-access/
git commit -m "feat: add request access form page"
```

---

## Task 10: Update Seed Data with Video Lessons

**Files:**
- Modify: `src/seed.ts`

**Context:** Currently all lessons are `type: 'document'` or `type: 'quiz'`. We need at least a few video-type lessons in the seed data so the guest course detail page has preview content. Since we can't upload actual video files during seeding (no file to upload), we'll change some existing lessons from `document` to `video` type. The video field will be empty but the type will be correct, demonstrating the structure.

**Step 1: Convert some lessons to video type**

In `src/seed.ts`, change these lesson types to `video`:

1. "Our Mission & Values" (onboarding course, first lesson) — change `type: 'document'` to `type: 'video'`
2. "Fire Evacuation Plan" (safety course, first lesson) — change `type: 'document'` to `type: 'video'`
3. "OAuth 2.0 and JWT" (API security course, first lesson) — change `type: 'document'` to `type: 'video'`

These changes make the first lesson of three courses into video lessons, giving the guest course detail page something to display in the preview section.

**Step 2: Reseed the database**

To pick up the changes, either:
- Drop the database and reseed: `docker compose down && docker compose up -d && SEED_DB=true pnpm dev`
- Or if you have a fresh database, just `SEED_DB=true pnpm dev`

**Step 3: Commit**

```bash
git add src/seed.ts
git commit -m "feat: add video-type lessons to seed data"
```

---

## Task 11: Final Verification

**Files:** None (manual testing)

**Step 1: Restart fresh**

Run: `docker compose down && docker compose up -d`
Run: `rm -rf .next && SEED_DB=true pnpm dev`

**Step 2: Test guest flow**

1. Visit http://localhost:3000/ — landing page with hero + 4 course cards
2. Click a course card — course detail with outline, modules, lessons
3. Click "Request Access" — form page
4. Submit the form — success message
5. Check http://localhost:3000/admin → Access Requests — should show the submission

**Step 3: Test learner flow**

1. Visit http://localhost:3000/admin/login — login as dev1@company.com / password123
2. Visit http://localhost:3000/dashboard — learner dashboard
3. Navigate to a course and verify everything still works

**Step 4: Run tests**

Run: `pnpm test:run`

Expected: All existing tests pass.

**Step 5: Commit if any fixes were needed**

```bash
git add -A
git commit -m "fix: address issues found during final verification"
```

# Video Storage, Guest View & Landing Page Design

**Goal:** Add S3-compatible video storage via Garage, a public guest experience for browsing courses, and a minimal landing page.

**Date:** 2026-02-15

---

## 1. Garage + Video Storage

**Infrastructure:** Garage runs as a Docker service alongside Postgres in `docker-compose.yml`. Single-node config, S3 API on port 3900, web UI on port 3902. One bucket: `lms-media`.

**Payload integration:** `@payloadcms/storage-s3` plugin configured in `payload.config.ts` pointing at Garage's S3 endpoint (`http://localhost:3900`). Applied to the `media` collection — all uploads (images and videos) go to Garage.

**Video serving:** Direct URLs from Garage. Public read on the bucket for v1. No signed URLs needed.

**Seed data:** Update `src/seed.ts` to include sample video references so courses have preview content.

## 2. Route Structure & Guest View

### New Route Layout

```
src/app/
  (guest)/                    # Public - no auth
    layout.tsx                # Minimal nav: logo, Login, Request Access
    page.tsx                  # Landing page (hero + course catalog)
    courses/[courseId]/
      page.tsx                # Course detail with outline + preview video
    request-access/
      page.tsx                # Request access form
  (learner)/                  # Authenticated - requires login
    layout.tsx                # Existing nav (dashboard/compliance)
    dashboard/
      page.tsx                # Dashboard (moved from current page.tsx)
    courses/...               # Existing course viewer (unchanged)
    compliance/...            # Existing compliance page (unchanged)
  (payload)/                  # Payload admin (unchanged)
```

### Key Changes

- `(learner)/page.tsx` dashboard moves to `(learner)/dashboard/page.tsx`
- `(learner)/layout.tsx` redirects unauthenticated users to `/` (landing) instead of `/admin/login`
- Guest pages use `overrideAccess: true` in server components to fetch published courses without auth
- Guest course detail shows modules, lesson titles, and first video lesson as preview

### Access Control Updates

- Courses: `read` access becomes `() => true` (public read for published)
- Modules & Lessons: `read` access becomes `() => true` (needed for outlines)
- Media: already `() => true`
- Enrollments, LessonProgress, ComplianceAssignments, Certificates: remain authenticated-only

### AccessRequests Collection

New lightweight collection for "Request Access" form submissions:
- Fields: name, email, department (optional text), reason (textarea), status (pending/approved/rejected)
- Access: create is public, read/update/delete is admin-only
- Admin can review requests in Payload admin panel

## 3. Landing Page Design

**Style:** Minimal & elegant. Generous whitespace, subtle transitions, muted color palette with one accent color. Notion/Linear aesthetic.

### Sections

1. **Hero** - Full-width, clean background with subtle gradient/geometric pattern. Large heading, one-line subheading, two buttons: "Browse Courses" (scrolls to catalog) + "Request Access". No images.

2. **Course Catalog** - Grid of all published courses. Each card: title, category badge, description excerpt, estimated duration, "View Course" link. Subtle hover elevation. Responsive: 1 col (mobile) -> 2 cols (tablet) -> 3 cols (desktop).

3. **Footer** - Minimal: company name, Login link, Request Access link.

### Tech

- Pure Tailwind CSS v4 (no additional UI libraries)
- Server components for data fetching
- CSS transitions for hover states
- Mobile-first responsive design

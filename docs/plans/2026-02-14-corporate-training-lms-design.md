# Corporate Training LMS — Design Document

**Date:** 2026-02-14
**Stack:** Payload CMS v3 + Next.js 15 + PostgreSQL

## Purpose

Internal corporate training LMS for a single company. Supports mixed media content (video, documents, slides, quizzes), course management with enrollment workflows, and compliance/mandatory training with deadlines.

## Architecture

Single Next.js application with Payload CMS embedded:

```
/app
  /admin       → Payload admin panel (training managers, admins, instructors)
  /(learner)   → Custom Next.js pages (learner portal)
  /api         → Payload auto-generated REST + custom endpoints
```

- **Database:** PostgreSQL via Payload's Drizzle adapter
- **File Storage:** Local filesystem (dev), S3-compatible (production)
- **Styling:** Tailwind CSS (learner portal)
- **Auth:** Payload built-in (JWT + HTTP-only cookies)

## Roles

| Role | Access |
|------|--------|
| **Admin** | Full system access |
| **Training Manager** | CRUD courses, manage enrollments, assign compliance training, view all reports |
| **Instructor** | CRUD courses/modules/lessons they created, read-only enrollments |
| **Department Manager** | Read-only courses, view enrollments/progress for their department |
| **Learner** | Read published courses they're enrolled in, write own progress |

## Data Model

### Users (extends Payload auth)
- name, email, role, department (relation), manager (self-relation)

### Departments
- name, description, manager (User relation)

### Courses
- title, description, thumbnail, category, status (draft/published)
- modules[] (ordered relation), estimatedDuration, createdBy

### Modules
- title, order, course (relation), lessons[] (ordered relation)

### Lessons
- title, type (video/document/slide/quiz/interactive)
- content (rich text / media / quiz config), duration, order, module (relation)

### Quizzes (embedded in lessons)
- questions[] with type (multiple-choice, true/false, short-answer)
- passingScore, maxAttempts

### Enrollments
- user, course, enrolledAt, enrolledBy
- status (not_started/in_progress/completed), progress (%), completedAt

### Lesson Progress
- user, lesson, enrollment
- status (not_started/in_progress/completed)
- quizScore, attempts, timeSpent

### Compliance Assignments
- course, assignedTo (users or department), deadline
- isRequired, assignedBy, status (pending/overdue/completed)

### Certificates
- user, course, issuedAt, certificateUrl

## Features (v1)

### Course Management (Admin Panel)
- CRUD for courses, modules, lessons via Payload admin
- Mixed media: video upload, PDF/slides, rich text
- Draft/publish workflow
- Quiz builder (multiple-choice, true/false)

### Enrollment & Assignment
- Manual enrollment by Training Manager
- Bulk enrollment by department
- Compliance assignments with mandatory deadlines

### Learner Portal (Custom Next.js pages)
- Dashboard: assigned courses, progress, upcoming deadlines
- Course viewer: sequential module/lesson navigation
- Video player with progress tracking
- Document viewer (PDF/slides inline)
- Quiz interface with immediate scoring
- Mark lesson complete

### Compliance Tracking
- Compliance status dashboard per department
- Overdue visual indicators
- Department Manager: team compliance view

### Progress & Reporting
- Per-user progress across courses
- Per-course completion rates
- Department-level compliance summary

## Project Structure

```
/src
  /collections     → Payload collection configs (Users, Courses, etc.)
  /access          → Access control functions per role
  /hooks           → Lifecycle hooks (progress calc, compliance checks)
  /endpoints       → Custom API endpoints (reports, bulk enrollment)
  /components      → Shared React components
/app
  /(learner)       → Learner portal pages
  /admin           → Payload admin (auto-configured)
```

## Testing Strategy
- Unit tests for access control functions and hooks
- Integration tests for enrollment/compliance workflows
- E2E tests for critical learner paths (enroll → complete lesson → complete course)

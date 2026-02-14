# Corporate Training LMS Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an internal corporate training LMS with course management, compliance tracking, and a learner portal on Payload CMS v3.

**Architecture:** Single Next.js 15 app with Payload CMS v3 embedded. Payload admin panel for admins/managers/instructors. Custom Next.js pages for the learner portal. PostgreSQL via Drizzle adapter.

**Tech Stack:** Payload CMS v3, Next.js 15 (App Router), PostgreSQL, Tailwind CSS, Vitest, TypeScript

**Design doc:** `docs/plans/2026-02-14-corporate-training-lms-design.md`

---

## Task 1: Project Scaffolding

**Files:**
- Create: entire project via `create-payload-app`
- Modify: `src/payload.config.ts`
- Modify: `package.json`

**Step 1: Scaffold the Payload CMS project**

```bash
cd /Users/rajusingh/personal/lms
npx create-payload-app@latest . --template blank --db postgres
```

Select pnpm when prompted. If the directory is non-empty (has `docs/` and `.git/`), move them aside first:

```bash
mv docs /tmp/lms-docs && mv .git /tmp/lms-git
npx create-payload-app@latest . --template blank --db postgres
mv /tmp/lms-docs/plans docs/plans && mv /tmp/lms-git .git
rm -rf /tmp/lms-docs /tmp/lms-git
```

**Step 2: Create `.env` from `.env.example`**

```bash
cp .env.example .env
```

Set `DATABASE_URL` to your PostgreSQL connection string:
```
DATABASE_URL=postgresql://localhost:5432/lms
PAYLOAD_SECRET=your-secret-key-at-least-32-chars
```

**Step 3: Install additional dependencies**

```bash
pnpm add -D vitest @payloadcms/db-sqlite
pnpm add tailwindcss @tailwindcss/postcss postcss
```

**Step 4: Verify the app starts**

```bash
pnpm dev
```

Expected: App starts at `http://localhost:3000`. Admin panel at `/admin`. You'll be prompted to create the first user.

**Step 5: Commit**

```bash
git add -A
git commit -m "chore: scaffold Payload CMS v3 project with Next.js 15"
```

---

## Task 2: Vitest Configuration

**Files:**
- Create: `vitest.config.ts`
- Create: `src/payload-test.config.ts`
- Modify: `package.json` (add test script)

**Step 1: Create `vitest.config.ts`**

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    hookTimeout: 90000,
    testTimeout: 90000,
  },
  resolve: {
    alias: {
      '@payload-config': path.resolve(__dirname, 'src/payload-test.config.ts'),
    },
  },
})
```

**Step 2: Create `src/payload-test.config.ts`**

This mirrors `payload.config.ts` but uses SQLite for fast isolated tests:

```typescript
// src/payload-test.config.ts
import { buildConfig } from 'payload'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import sharp from 'sharp'
import path from 'path'
import { fileURLToPath } from 'url'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Import collections (will be created in subsequent tasks)
import { Users } from './collections/Users'

export default buildConfig({
  db: sqliteAdapter({
    client: { url: 'file:./test.db' },
    push: true,
  }),
  editor: lexicalEditor(),
  secret: 'test-secret-that-is-at-least-32-chars-long',
  collections: [Users],
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  admin: {
    disabled: true,
  },
})
```

Note: This file will be updated as we add collections. Each task that adds a collection must also add it here.

**Step 3: Add test script to `package.json`**

Add to the `"scripts"` section:
```json
"test": "PAYLOAD_DROP_DATABASE=true vitest",
"test:run": "PAYLOAD_DROP_DATABASE=true vitest run"
```

**Step 4: Add `test.db` to `.gitignore`**

Append to `.gitignore`:
```
test.db
```

**Step 5: Commit**

```bash
git add vitest.config.ts src/payload-test.config.ts package.json .gitignore
git commit -m "chore: add Vitest config with SQLite test database"
```

---

## Task 3: Users Collection with Roles

**Files:**
- Modify: `src/collections/Users.ts`
- Create: `src/access/index.ts`
- Create: `src/access/users.test.ts`
- Modify: `src/payload.config.ts` (if needed)
- Modify: `src/payload-test.config.ts`

**Step 1: Write failing test for user roles**

```typescript
// src/access/users.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '../payload-test.config'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
}, 90000)

afterAll(async () => {
  await payload.destroy()
})

describe('Users collection', () => {
  it('should create a user with a role', async () => {
    const user = await payload.create({
      collection: 'users',
      data: {
        email: 'admin@test.com',
        password: 'test-password-123',
        name: 'Test Admin',
        role: 'admin',
      },
    })

    expect(user.role).toBe('admin')
    expect(user.name).toBe('Test Admin')
  })

  it('should default role to learner', async () => {
    const user = await payload.create({
      collection: 'users',
      data: {
        email: 'learner@test.com',
        password: 'test-password-123',
        name: 'Test Learner',
      },
    })

    expect(user.role).toBe('learner')
  })

  it('should support all five roles', async () => {
    const roles = ['admin', 'training_manager', 'instructor', 'department_manager', 'learner']
    for (const role of roles) {
      const user = await payload.create({
        collection: 'users',
        data: {
          email: `${role}@test.com`,
          password: 'test-password-123',
          name: `Test ${role}`,
          role,
        },
      })
      expect(user.role).toBe(role)
    }
  })
})
```

**Step 2: Run test to verify it fails**

```bash
pnpm test:run src/access/users.test.ts
```

Expected: FAIL — `role` and `name` fields don't exist yet.

**Step 3: Implement Users collection with roles**

```typescript
// src/collections/Users.ts
import type { CollectionConfig } from 'payload'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role'],
    group: 'Admin',
  },
  auth: true,
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'learner',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Training Manager', value: 'training_manager' },
        { label: 'Instructor', value: 'instructor' },
        { label: 'Department Manager', value: 'department_manager' },
        { label: 'Learner', value: 'learner' },
      ],
      access: {
        update: ({ req: { user } }) => user?.role === 'admin',
      },
    },
    {
      name: 'department',
      type: 'relationship',
      relationTo: 'departments',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'manager',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
      },
    },
  ],
}
```

**Step 4: Create access control helpers**

```typescript
// src/access/index.ts
import type { Access, FieldAccess } from 'payload'

export type Role = 'admin' | 'training_manager' | 'instructor' | 'department_manager' | 'learner'

export const checkRole = (roles: Role[], user: any): boolean => {
  if (!user) return false
  return roles.includes(user.role)
}

export const isAdmin: Access = ({ req: { user } }) => {
  return checkRole(['admin'], user)
}

export const isAdminOrTrainingManager: Access = ({ req: { user } }) => {
  return checkRole(['admin', 'training_manager'], user)
}

export const isAdminOrTrainingManagerOrInstructor: Access = ({ req: { user } }) => {
  return checkRole(['admin', 'training_manager', 'instructor'], user)
}

export const isAuthenticated: Access = ({ req: { user } }) => {
  return Boolean(user)
}

export const isAdminFieldAccess: FieldAccess = ({ req: { user } }) => {
  return checkRole(['admin'], user)
}
```

**Step 5: Run test to verify it passes**

```bash
pnpm test:run src/access/users.test.ts
```

Expected: PASS (the department relation will warn since departments collection doesn't exist yet — that's fine for now, tests should still pass).

Note: If the test fails because the `departments` collection doesn't exist yet, temporarily remove the `department` field from Users and add it back in Task 4. Keep `manager` (self-referencing is fine).

**Step 6: Commit**

```bash
git add src/collections/Users.ts src/access/index.ts src/access/users.test.ts
git commit -m "feat: add user roles and access control helpers"
```

---

## Task 4: Departments Collection

**Files:**
- Create: `src/collections/Departments.ts`
- Create: `src/collections/departments.test.ts`
- Modify: `src/payload.config.ts` (add Departments)
- Modify: `src/payload-test.config.ts` (add Departments)

**Step 1: Write failing test**

```typescript
// src/collections/departments.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '../payload-test.config'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
}, 90000)

afterAll(async () => {
  await payload.destroy()
})

describe('Departments collection', () => {
  it('should create a department', async () => {
    const dept = await payload.create({
      collection: 'departments',
      data: {
        name: 'Engineering',
        description: 'Software engineering team',
      },
    })

    expect(dept.name).toBe('Engineering')
    expect(dept.description).toBe('Software engineering team')
  })

  it('should assign a manager to a department', async () => {
    const manager = await payload.create({
      collection: 'users',
      data: {
        email: 'deptmgr@test.com',
        password: 'test-password-123',
        name: 'Dept Manager',
        role: 'department_manager',
      },
    })

    const dept = await payload.create({
      collection: 'departments',
      data: {
        name: 'Sales',
        manager: manager.id,
      },
    })

    expect(dept.manager).toBe(manager.id)
  })
})
```

**Step 2: Run test to verify it fails**

```bash
pnpm test:run src/collections/departments.test.ts
```

Expected: FAIL — `departments` collection doesn't exist.

**Step 3: Implement Departments collection**

```typescript
// src/collections/Departments.ts
import type { CollectionConfig } from 'payload'
import { isAdmin, isAdminOrTrainingManager, isAuthenticated } from '../access'

export const Departments: CollectionConfig = {
  slug: 'departments',
  admin: {
    useAsTitle: 'name',
    group: 'Admin',
  },
  access: {
    read: isAuthenticated,
    create: isAdmin,
    update: isAdminOrTrainingManager,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'manager',
      type: 'relationship',
      relationTo: 'users',
    },
  ],
}
```

**Step 4: Register in both configs**

Add `Departments` to the `collections` array in both `src/payload.config.ts` and `src/payload-test.config.ts`:

```typescript
import { Departments } from './collections/Departments'
// ... in collections array:
collections: [Users, Departments],
```

Now also add the `department` relationship field to `Users.ts` if it was temporarily removed in Task 3.

**Step 5: Run test to verify it passes**

```bash
pnpm test:run src/collections/departments.test.ts
```

Expected: PASS

**Step 6: Commit**

```bash
git add src/collections/Departments.ts src/collections/departments.test.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: add Departments collection with manager relationship"
```

---

## Task 5: Media Collection

**Files:**
- Modify: `src/collections/Media.ts`
- Modify: `src/payload.config.ts`
- Modify: `src/payload-test.config.ts`

**Step 1: Implement Media collection**

No TDD for this — it's mostly configuration. Replace the generated `Media.ts`:

```typescript
// src/collections/Media.ts
import type { CollectionConfig } from 'payload'
import { isAuthenticated } from '../access'

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    group: 'Content',
  },
  access: {
    read: () => true,
    create: isAuthenticated,
    update: isAuthenticated,
    delete: isAuthenticated,
  },
  upload: {
    mimeTypes: [
      'image/*',
      'application/pdf',
      'video/*',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    imageSizes: [
      {
        name: 'thumbnail',
        width: 300,
        height: 300,
        position: 'centre',
      },
      {
        name: 'medium',
        width: 800,
        height: undefined,
        position: 'centre',
      },
    ],
    adminThumbnail: 'thumbnail',
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
    },
  ],
}
```

**Step 2: Register in both configs**

Add `Media` to the `collections` array in both configs.

**Step 3: Verify dev server still starts**

```bash
pnpm dev
```

**Step 4: Commit**

```bash
git add src/collections/Media.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: configure Media collection for mixed media uploads"
```

---

## Task 6: Courses Collection

**Files:**
- Create: `src/collections/Courses.ts`
- Create: `src/collections/courses.test.ts`
- Modify: `src/payload.config.ts`
- Modify: `src/payload-test.config.ts`

**Step 1: Write failing test**

```typescript
// src/collections/courses.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '../payload-test.config'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
}, 90000)

afterAll(async () => {
  await payload.destroy()
})

describe('Courses collection', () => {
  it('should create a course in draft status', async () => {
    const instructor = await payload.create({
      collection: 'users',
      data: {
        email: 'instructor@test.com',
        password: 'test-password-123',
        name: 'Instructor',
        role: 'instructor',
      },
    })

    const course = await payload.create({
      collection: 'courses',
      data: {
        title: 'Onboarding 101',
        description: 'New employee onboarding course',
        category: 'onboarding',
        createdBy: instructor.id,
      },
    })

    expect(course.title).toBe('Onboarding 101')
    expect(course._status).toBe('draft')
  })

  it('should only allow admins/training managers/instructors to create courses', async () => {
    const learner = await payload.create({
      collection: 'users',
      data: {
        email: 'learner-courses@test.com',
        password: 'test-password-123',
        name: 'Learner',
        role: 'learner',
      },
    })

    await expect(
      payload.create({
        collection: 'courses',
        data: {
          title: 'Unauthorized Course',
          createdBy: learner.id,
        },
        overrideAccess: false,
        user: learner,
      })
    ).rejects.toThrow()
  })
})
```

**Step 2: Run test to verify it fails**

```bash
pnpm test:run src/collections/courses.test.ts
```

Expected: FAIL

**Step 3: Implement Courses collection**

```typescript
// src/collections/Courses.ts
import type { CollectionConfig } from 'payload'
import {
  isAdmin,
  isAdminOrTrainingManager,
  isAdminOrTrainingManagerOrInstructor,
  isAuthenticated,
} from '../access'

export const Courses: CollectionConfig = {
  slug: 'courses',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', '_status', 'createdBy'],
    group: 'Content',
  },
  access: {
    read: isAuthenticated,
    create: isAdminOrTrainingManagerOrInstructor,
    update: ({ req: { user } }) => {
      if (!user) return false
      if (['admin', 'training_manager'].includes(user.role)) return true
      // Instructors can only update courses they created
      return { createdBy: { equals: user.id } }
    },
    delete: isAdminOrTrainingManager,
  },
  versions: {
    drafts: true,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'category',
      type: 'select',
      options: [
        { label: 'Onboarding', value: 'onboarding' },
        { label: 'Compliance', value: 'compliance' },
        { label: 'Technical', value: 'technical' },
        { label: 'Leadership', value: 'leadership' },
        { label: 'Safety', value: 'safety' },
        { label: 'Other', value: 'other' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'estimatedDuration',
      type: 'number',
      admin: {
        description: 'Estimated duration in minutes',
        position: 'sidebar',
      },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      admin: {
        position: 'sidebar',
      },
    },
  ],
}
```

**Step 4: Register in both configs**

```typescript
import { Courses } from './collections/Courses'
// collections: [Users, Departments, Media, Courses],
```

**Step 5: Run test to verify it passes**

```bash
pnpm test:run src/collections/courses.test.ts
```

Expected: PASS

**Step 6: Commit**

```bash
git add src/collections/Courses.ts src/collections/courses.test.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: add Courses collection with draft/publish and role-based access"
```

---

## Task 7: Modules Collection

**Files:**
- Create: `src/collections/Modules.ts`
- Modify: `src/collections/Courses.ts` (add join field)
- Modify: both configs

**Step 1: Implement Modules collection**

```typescript
// src/collections/Modules.ts
import type { CollectionConfig } from 'payload'
import {
  isAdminOrTrainingManagerOrInstructor,
  isAdminOrTrainingManager,
  isAuthenticated,
} from '../access'

export const Modules: CollectionConfig = {
  slug: 'modules',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'course', 'order'],
    group: 'Content',
  },
  access: {
    read: isAuthenticated,
    create: isAdminOrTrainingManagerOrInstructor,
    update: isAdminOrTrainingManagerOrInstructor,
    delete: isAdminOrTrainingManager,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'course',
      type: 'relationship',
      relationTo: 'courses',
      required: true,
    },
    {
      name: 'order',
      type: 'number',
      required: true,
      defaultValue: 0,
      admin: {
        position: 'sidebar',
      },
    },
  ],
}
```

**Step 2: Add a `join` field to Courses to show its modules**

Add this field to `src/collections/Courses.ts` fields array:

```typescript
{
  name: 'modules',
  type: 'join',
  collection: 'modules',
  on: 'course',
  defaultSort: 'order',
},
```

**Step 3: Register in both configs**

```typescript
import { Modules } from './collections/Modules'
// collections: [Users, Departments, Media, Courses, Modules],
```

**Step 4: Verify dev server starts**

```bash
pnpm dev
```

**Step 5: Commit**

```bash
git add src/collections/Modules.ts src/collections/Courses.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: add Modules collection linked to Courses"
```

---

## Task 8: Lessons Collection

**Files:**
- Create: `src/collections/Lessons.ts`
- Modify: `src/collections/Modules.ts` (add join field)
- Modify: both configs

**Step 1: Implement Lessons collection**

```typescript
// src/collections/Lessons.ts
import type { CollectionConfig } from 'payload'
import {
  isAdminOrTrainingManagerOrInstructor,
  isAdminOrTrainingManager,
  isAuthenticated,
} from '../access'

export const Lessons: CollectionConfig = {
  slug: 'lessons',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'type', 'module', 'order'],
    group: 'Content',
  },
  access: {
    read: isAuthenticated,
    create: isAdminOrTrainingManagerOrInstructor,
    update: isAdminOrTrainingManagerOrInstructor,
    delete: isAdminOrTrainingManager,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'module',
      type: 'relationship',
      relationTo: 'modules',
      required: true,
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Video', value: 'video' },
        { label: 'Document', value: 'document' },
        { label: 'Slide', value: 'slide' },
        { label: 'Quiz', value: 'quiz' },
        { label: 'Interactive', value: 'interactive' },
      ],
    },
    {
      name: 'content',
      type: 'richText',
      admin: {
        condition: (data) => data?.type !== 'quiz' && data?.type !== 'video',
      },
    },
    {
      name: 'video',
      type: 'upload',
      relationTo: 'media',
      admin: {
        condition: (data) => data?.type === 'video',
      },
    },
    {
      name: 'document',
      type: 'upload',
      relationTo: 'media',
      admin: {
        condition: (data) => data?.type === 'document' || data?.type === 'slide',
      },
    },
    {
      name: 'quiz',
      type: 'group',
      admin: {
        condition: (data) => data?.type === 'quiz',
      },
      fields: [
        {
          name: 'passingScore',
          type: 'number',
          required: true,
          defaultValue: 70,
          min: 0,
          max: 100,
          admin: {
            description: 'Minimum percentage to pass',
          },
        },
        {
          name: 'maxAttempts',
          type: 'number',
          defaultValue: 3,
          min: 1,
        },
        {
          name: 'questions',
          type: 'array',
          required: true,
          minRows: 1,
          fields: [
            {
              name: 'questionText',
              type: 'text',
              required: true,
            },
            {
              name: 'questionType',
              type: 'select',
              required: true,
              options: [
                { label: 'Multiple Choice', value: 'multiple_choice' },
                { label: 'True/False', value: 'true_false' },
              ],
            },
            {
              name: 'options',
              type: 'array',
              required: true,
              minRows: 2,
              fields: [
                {
                  name: 'text',
                  type: 'text',
                  required: true,
                },
                {
                  name: 'isCorrect',
                  type: 'checkbox',
                  defaultValue: false,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'duration',
      type: 'number',
      admin: {
        description: 'Duration in minutes',
        position: 'sidebar',
      },
    },
    {
      name: 'order',
      type: 'number',
      required: true,
      defaultValue: 0,
      admin: {
        position: 'sidebar',
      },
    },
  ],
}
```

**Step 2: Add join field to Modules**

Add to `src/collections/Modules.ts` fields array:

```typescript
{
  name: 'lessons',
  type: 'join',
  collection: 'lessons',
  on: 'module',
  defaultSort: 'order',
},
```

**Step 3: Register in both configs**

```typescript
import { Lessons } from './collections/Lessons'
// collections: [Users, Departments, Media, Courses, Modules, Lessons],
```

**Step 4: Verify dev server starts**

```bash
pnpm dev
```

**Step 5: Commit**

```bash
git add src/collections/Lessons.ts src/collections/Modules.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: add Lessons collection with quiz builder and mixed media"
```

---

## Task 9: Enrollments Collection

**Files:**
- Create: `src/collections/Enrollments.ts`
- Create: `src/collections/enrollments.test.ts`
- Modify: both configs

**Step 1: Write failing test**

```typescript
// src/collections/enrollments.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '../payload-test.config'

let payload: Payload
let instructor: any
let learner: any
let course: any

beforeAll(async () => {
  payload = await getPayload({ config })

  instructor = await payload.create({
    collection: 'users',
    data: { email: 'inst-enroll@test.com', password: 'test-pw-123', name: 'Inst', role: 'instructor' },
  })
  learner = await payload.create({
    collection: 'users',
    data: { email: 'learn-enroll@test.com', password: 'test-pw-123', name: 'Learn', role: 'learner' },
  })
  course = await payload.create({
    collection: 'courses',
    data: { title: 'Test Course', createdBy: instructor.id },
  })
}, 90000)

afterAll(async () => {
  await payload.destroy()
})

describe('Enrollments collection', () => {
  it('should create an enrollment', async () => {
    const enrollment = await payload.create({
      collection: 'enrollments',
      data: {
        user: learner.id,
        course: course.id,
        enrolledBy: instructor.id,
      },
    })

    expect(enrollment.user).toBe(learner.id)
    expect(enrollment.status).toBe('not_started')
    expect(enrollment.progress).toBe(0)
  })

  it('should not allow learners to create enrollments', async () => {
    await expect(
      payload.create({
        collection: 'enrollments',
        data: {
          user: learner.id,
          course: course.id,
          enrolledBy: learner.id,
        },
        overrideAccess: false,
        user: learner,
      })
    ).rejects.toThrow()
  })
})
```

**Step 2: Run test to verify it fails**

```bash
pnpm test:run src/collections/enrollments.test.ts
```

Expected: FAIL

**Step 3: Implement Enrollments collection**

```typescript
// src/collections/Enrollments.ts
import type { CollectionConfig } from 'payload'
import { isAdmin, isAdminOrTrainingManager, checkRole } from '../access'

export const Enrollments: CollectionConfig = {
  slug: 'enrollments',
  admin: {
    defaultColumns: ['user', 'course', 'status', 'progress', 'enrolledAt'],
    group: 'Training',
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      if (user.role === 'department_manager') {
        // Department managers: handled via custom endpoint for now
        // Return only their own enrollments from this access function
        return { user: { equals: user.id } }
      }
      // Learners and instructors see only their own enrollments
      return { user: { equals: user.id } }
    },
    create: isAdminOrTrainingManager,
    update: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      // Learners can update their own enrollment (for progress)
      return { user: { equals: user.id } }
    },
    delete: isAdmin,
  },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'course',
      type: 'relationship',
      relationTo: 'courses',
      required: true,
      index: true,
    },
    {
      name: 'enrolledBy',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'not_started',
      options: [
        { label: 'Not Started', value: 'not_started' },
        { label: 'In Progress', value: 'in_progress' },
        { label: 'Completed', value: 'completed' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'progress',
      type: 'number',
      defaultValue: 0,
      min: 0,
      max: 100,
      admin: {
        description: 'Completion percentage',
        position: 'sidebar',
      },
    },
    {
      name: 'completedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
      },
    },
  ],
  timestamps: true,
}
```

**Step 4: Register in both configs**

```typescript
import { Enrollments } from './collections/Enrollments'
// collections: [Users, Departments, Media, Courses, Modules, Lessons, Enrollments],
```

**Step 5: Run test to verify it passes**

```bash
pnpm test:run src/collections/enrollments.test.ts
```

Expected: PASS

**Step 6: Commit**

```bash
git add src/collections/Enrollments.ts src/collections/enrollments.test.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: add Enrollments collection with role-based access"
```

---

## Task 10: Lesson Progress Collection

**Files:**
- Create: `src/collections/LessonProgress.ts`
- Modify: both configs

**Step 1: Implement LessonProgress collection**

```typescript
// src/collections/LessonProgress.ts
import type { CollectionConfig } from 'payload'
import { checkRole } from '../access'

export const LessonProgress: CollectionConfig = {
  slug: 'lesson-progress',
  admin: {
    defaultColumns: ['user', 'lesson', 'status', 'quizScore'],
    group: 'Training',
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      return { user: { equals: user.id } }
    },
    create: ({ req: { user } }) => {
      if (!user) return false
      // Learners can create their own progress, admins/managers can too
      return true
    },
    update: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      return { user: { equals: user.id } }
    },
    delete: ({ req: { user } }) => checkRole(['admin'], user),
  },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'lesson',
      type: 'relationship',
      relationTo: 'lessons',
      required: true,
      index: true,
    },
    {
      name: 'enrollment',
      type: 'relationship',
      relationTo: 'enrollments',
      required: true,
      index: true,
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'not_started',
      options: [
        { label: 'Not Started', value: 'not_started' },
        { label: 'In Progress', value: 'in_progress' },
        { label: 'Completed', value: 'completed' },
      ],
    },
    {
      name: 'quizScore',
      type: 'number',
      min: 0,
      max: 100,
    },
    {
      name: 'attempts',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'timeSpent',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Time spent in seconds',
      },
    },
  ],
  timestamps: true,
}
```

**Step 2: Register in both configs**

```typescript
import { LessonProgress } from './collections/LessonProgress'
```

**Step 3: Verify dev server starts**

```bash
pnpm dev
```

**Step 4: Commit**

```bash
git add src/collections/LessonProgress.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: add LessonProgress collection for tracking learner progress"
```

---

## Task 11: Compliance Assignments Collection

**Files:**
- Create: `src/collections/ComplianceAssignments.ts`
- Create: `src/collections/compliance.test.ts`
- Modify: both configs

**Step 1: Write failing test**

```typescript
// src/collections/compliance.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '../payload-test.config'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
}, 90000)

afterAll(async () => {
  await payload.destroy()
})

describe('Compliance Assignments', () => {
  it('should create a compliance assignment with a deadline', async () => {
    const manager = await payload.create({
      collection: 'users',
      data: { email: 'tm-comp@test.com', password: 'test-pw-123', name: 'TM', role: 'training_manager' },
    })
    const learner = await payload.create({
      collection: 'users',
      data: { email: 'learn-comp@test.com', password: 'test-pw-123', name: 'Learner', role: 'learner' },
    })
    const instructor = await payload.create({
      collection: 'users',
      data: { email: 'inst-comp@test.com', password: 'test-pw-123', name: 'Inst', role: 'instructor' },
    })
    const course = await payload.create({
      collection: 'courses',
      data: { title: 'Safety Training', category: 'compliance', createdBy: instructor.id },
    })

    const assignment = await payload.create({
      collection: 'compliance-assignments',
      data: {
        course: course.id,
        assignedUsers: [learner.id],
        deadline: '2026-03-31',
        isRequired: true,
        assignedBy: manager.id,
      },
    })

    expect(assignment.isRequired).toBe(true)
    expect(assignment.status).toBe('pending')
  })
})
```

**Step 2: Run test to verify it fails**

```bash
pnpm test:run src/collections/compliance.test.ts
```

**Step 3: Implement Compliance Assignments collection**

```typescript
// src/collections/ComplianceAssignments.ts
import type { CollectionConfig } from 'payload'
import { isAdminOrTrainingManager, checkRole } from '../access'

export const ComplianceAssignments: CollectionConfig = {
  slug: 'compliance-assignments',
  admin: {
    defaultColumns: ['course', 'deadline', 'status', 'isRequired'],
    group: 'Training',
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      if (user.role === 'department_manager') {
        // Will be filtered by department in custom endpoint
        return true
      }
      // Learners see assignments targeted at them
      return {
        assignedUsers: { contains: user.id },
      }
    },
    create: isAdminOrTrainingManager,
    update: isAdminOrTrainingManager,
    delete: isAdminOrTrainingManager,
  },
  fields: [
    {
      name: 'course',
      type: 'relationship',
      relationTo: 'courses',
      required: true,
    },
    {
      name: 'assignedUsers',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
    },
    {
      name: 'assignedDepartment',
      type: 'relationship',
      relationTo: 'departments',
    },
    {
      name: 'deadline',
      type: 'date',
      required: true,
    },
    {
      name: 'isRequired',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'assignedBy',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Overdue', value: 'overdue' },
        { label: 'Completed', value: 'completed' },
      ],
    },
  ],
  timestamps: true,
}
```

**Step 4: Register in both configs**

```typescript
import { ComplianceAssignments } from './collections/ComplianceAssignments'
```

**Step 5: Run test to verify it passes**

```bash
pnpm test:run src/collections/compliance.test.ts
```

Expected: PASS

**Step 6: Commit**

```bash
git add src/collections/ComplianceAssignments.ts src/collections/compliance.test.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: add Compliance Assignments with deadline tracking"
```

---

## Task 12: Certificates Collection

**Files:**
- Create: `src/collections/Certificates.ts`
- Modify: both configs

**Step 1: Implement Certificates collection**

```typescript
// src/collections/Certificates.ts
import type { CollectionConfig } from 'payload'
import { checkRole } from '../access'

export const Certificates: CollectionConfig = {
  slug: 'certificates',
  admin: {
    defaultColumns: ['user', 'course', 'issuedAt'],
    group: 'Training',
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      return { user: { equals: user.id } }
    },
    create: ({ req: { user } }) => checkRole(['admin', 'training_manager'], user),
    update: ({ req: { user } }) => checkRole(['admin'], user),
    delete: ({ req: { user } }) => checkRole(['admin'], user),
  },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'course',
      type: 'relationship',
      relationTo: 'courses',
      required: true,
    },
    {
      name: 'issuedAt',
      type: 'date',
      required: true,
    },
    {
      name: 'certificateNumber',
      type: 'text',
      unique: true,
    },
  ],
  timestamps: true,
}
```

**Step 2: Register in both configs**

**Step 3: Commit**

```bash
git add src/collections/Certificates.ts src/payload.config.ts src/payload-test.config.ts
git commit -m "feat: add Certificates collection"
```

---

## Task 13: Progress Calculation Hook

**Files:**
- Create: `src/hooks/calculateProgress.ts`
- Create: `src/hooks/calculateProgress.test.ts`
- Modify: `src/collections/LessonProgress.ts` (add hook)

**Step 1: Write failing test**

```typescript
// src/hooks/calculateProgress.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '../payload-test.config'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
}, 90000)

afterAll(async () => {
  await payload.destroy()
})

describe('Progress calculation hook', () => {
  it('should update enrollment progress when a lesson is completed', async () => {
    // Setup: create instructor, learner, course, module, 2 lessons, enrollment
    const instructor = await payload.create({
      collection: 'users',
      data: { email: 'inst-hook@test.com', password: 'test-pw-123', name: 'Inst', role: 'instructor' },
    })
    const learner = await payload.create({
      collection: 'users',
      data: { email: 'learn-hook@test.com', password: 'test-pw-123', name: 'Learn', role: 'learner' },
    })
    const course = await payload.create({
      collection: 'courses',
      data: { title: 'Hook Test Course', createdBy: instructor.id },
    })
    const module = await payload.create({
      collection: 'modules',
      data: { title: 'Module 1', course: course.id, order: 1 },
    })
    const lesson1 = await payload.create({
      collection: 'lessons',
      data: { title: 'Lesson 1', module: module.id, type: 'document', order: 1 },
    })
    const lesson2 = await payload.create({
      collection: 'lessons',
      data: { title: 'Lesson 2', module: module.id, type: 'document', order: 2 },
    })
    const enrollment = await payload.create({
      collection: 'enrollments',
      data: { user: learner.id, course: course.id, enrolledBy: instructor.id },
    })

    // Complete lesson 1
    await payload.create({
      collection: 'lesson-progress',
      data: {
        user: learner.id,
        lesson: lesson1.id,
        enrollment: enrollment.id,
        status: 'completed',
      },
    })

    // Check enrollment progress updated to 50%
    const updatedEnrollment = await payload.findByID({
      collection: 'enrollments',
      id: enrollment.id,
    })

    expect(updatedEnrollment.progress).toBe(50)
    expect(updatedEnrollment.status).toBe('in_progress')
  })
})
```

**Step 2: Run test to verify it fails**

```bash
pnpm test:run src/hooks/calculateProgress.test.ts
```

Expected: FAIL — progress stays at 0

**Step 3: Implement the hook**

```typescript
// src/hooks/calculateProgress.ts
import type { CollectionAfterChangeHook } from 'payload'

export const calculateProgress: CollectionAfterChangeHook = async ({
  doc,
  req,
  operation,
}) => {
  if (operation !== 'create' && operation !== 'update') return doc
  if (doc.status !== 'completed') return doc

  const { payload } = req
  const enrollmentId = typeof doc.enrollment === 'object' ? doc.enrollment.id : doc.enrollment

  // Get the enrollment to find the course
  const enrollment = await payload.findByID({
    collection: 'enrollments',
    id: enrollmentId,
    depth: 0,
  })

  const courseId = typeof enrollment.course === 'object' ? enrollment.course.id : enrollment.course

  // Get all modules for this course
  const modules = await payload.find({
    collection: 'modules',
    where: { course: { equals: courseId } },
    limit: 100,
    depth: 0,
  })

  // Get all lessons for these modules
  const moduleIds = modules.docs.map((m) => m.id)
  const lessons = await payload.find({
    collection: 'lessons',
    where: { module: { in: moduleIds } },
    limit: 1000,
    depth: 0,
  })

  const totalLessons = lessons.totalDocs
  if (totalLessons === 0) return doc

  // Count completed lessons for this enrollment
  const completedProgress = await payload.find({
    collection: 'lesson-progress',
    where: {
      and: [
        { enrollment: { equals: enrollmentId } },
        { status: { equals: 'completed' } },
      ],
    },
    limit: 0,
    depth: 0,
  })

  const completedCount = completedProgress.totalDocs
  const progress = Math.round((completedCount / totalLessons) * 100)

  // Update enrollment
  const updateData: Record<string, any> = { progress }
  if (progress === 100) {
    updateData.status = 'completed'
    updateData.completedAt = new Date().toISOString()
  } else if (progress > 0) {
    updateData.status = 'in_progress'
  }

  await payload.update({
    collection: 'enrollments',
    id: enrollmentId,
    data: updateData,
  })

  return doc
}
```

**Step 4: Add hook to LessonProgress collection**

In `src/collections/LessonProgress.ts`, add:

```typescript
import { calculateProgress } from '../hooks/calculateProgress'

// Add to the collection config:
hooks: {
  afterChange: [calculateProgress],
},
```

**Step 5: Run test to verify it passes**

```bash
pnpm test:run src/hooks/calculateProgress.test.ts
```

Expected: PASS

**Step 6: Commit**

```bash
git add src/hooks/calculateProgress.ts src/hooks/calculateProgress.test.ts src/collections/LessonProgress.ts
git commit -m "feat: add progress calculation hook on lesson completion"
```

---

## Task 14: Bulk Enrollment Endpoint

**Files:**
- Create: `src/endpoints/bulkEnroll.ts`
- Create: `src/endpoints/bulkEnroll.test.ts`
- Modify: `src/collections/Enrollments.ts` (add endpoint)

**Step 1: Write failing test**

```typescript
// src/endpoints/bulkEnroll.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '../payload-test.config'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
}, 90000)

afterAll(async () => {
  await payload.destroy()
})

describe('Bulk enrollment', () => {
  it('should enroll all users in a department', async () => {
    // Setup
    const manager = await payload.create({
      collection: 'users',
      data: { email: 'tm-bulk@test.com', password: 'test-pw-123', name: 'TM', role: 'training_manager' },
    })

    const dept = await payload.create({
      collection: 'departments',
      data: { name: 'Bulk Test Dept' },
    })

    const learner1 = await payload.create({
      collection: 'users',
      data: { email: 'bulk1@test.com', password: 'test-pw-123', name: 'L1', role: 'learner', department: dept.id },
    })
    const learner2 = await payload.create({
      collection: 'users',
      data: { email: 'bulk2@test.com', password: 'test-pw-123', name: 'L2', role: 'learner', department: dept.id },
    })

    const instructor = await payload.create({
      collection: 'users',
      data: { email: 'inst-bulk@test.com', password: 'test-pw-123', name: 'Inst', role: 'instructor' },
    })
    const course = await payload.create({
      collection: 'courses',
      data: { title: 'Bulk Test Course', createdBy: instructor.id },
    })

    // Perform bulk enrollment via local API (simulating what the endpoint does)
    const usersInDept = await payload.find({
      collection: 'users',
      where: { department: { equals: dept.id } },
      limit: 1000,
    })

    const enrollments = await Promise.all(
      usersInDept.docs.map((user) =>
        payload.create({
          collection: 'enrollments',
          data: {
            user: user.id,
            course: course.id,
            enrolledBy: manager.id,
          },
        })
      )
    )

    expect(enrollments).toHaveLength(2)
    expect(enrollments[0].status).toBe('not_started')
  })
})
```

**Step 2: Run test to verify it fails**

```bash
pnpm test:run src/endpoints/bulkEnroll.test.ts
```

Expected: FAIL or PASS (depending on whether all collections are registered). If it passes, that's fine — the logic test validates the approach.

**Step 3: Implement bulk enrollment endpoint**

```typescript
// src/endpoints/bulkEnroll.ts
import type { Endpoint } from 'payload'
import { addDataAndFileToRequest, headersWithCors } from 'payload'

export const bulkEnrollEndpoint: Endpoint = {
  path: '/bulk-enroll',
  method: 'post',
  handler: async (req) => {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!['admin', 'training_manager'].includes(req.user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    await addDataAndFileToRequest(req)
    const { courseId, departmentId, userIds } = req.data as {
      courseId: string
      departmentId?: string
      userIds?: string[]
    }

    if (!courseId) {
      return Response.json({ error: 'courseId is required' }, { status: 400 })
    }

    let targetUserIds: string[] = userIds || []

    // If departmentId provided, get all users in that department
    if (departmentId) {
      const usersInDept = await req.payload.find({
        collection: 'users',
        where: { department: { equals: departmentId } },
        limit: 1000,
        depth: 0,
      })
      targetUserIds = usersInDept.docs.map((u) => String(u.id))
    }

    if (targetUserIds.length === 0) {
      return Response.json({ error: 'No users to enroll' }, { status: 400 })
    }

    // Check for existing enrollments to avoid duplicates
    const existing = await req.payload.find({
      collection: 'enrollments',
      where: {
        and: [
          { course: { equals: courseId } },
          { user: { in: targetUserIds } },
        ],
      },
      limit: 1000,
      depth: 0,
    })

    const existingUserIds = new Set(
      existing.docs.map((e) => String(typeof e.user === 'object' ? e.user.id : e.user))
    )
    const newUserIds = targetUserIds.filter((id) => !existingUserIds.has(id))

    const enrollments = await Promise.all(
      newUserIds.map((userId) =>
        req.payload.create({
          collection: 'enrollments',
          data: {
            user: userId,
            course: courseId,
            enrolledBy: String(req.user!.id),
          },
        })
      )
    )

    return Response.json(
      {
        enrolled: enrollments.length,
        skipped: targetUserIds.length - newUserIds.length,
      },
      { headers: headersWithCors({ headers: new Headers(), req }) }
    )
  },
}
```

**Step 4: Add endpoint to Enrollments collection**

In `src/collections/Enrollments.ts`:

```typescript
import { bulkEnrollEndpoint } from '../endpoints/bulkEnroll'

// Add to collection config:
endpoints: [bulkEnrollEndpoint],
```

**Step 5: Run test to verify it passes**

```bash
pnpm test:run src/endpoints/bulkEnroll.test.ts
```

**Step 6: Commit**

```bash
git add src/endpoints/bulkEnroll.ts src/endpoints/bulkEnroll.test.ts src/collections/Enrollments.ts
git commit -m "feat: add bulk enrollment endpoint by department"
```

---

## Task 15: Learner Portal — Layout and Dashboard

**Files:**
- Create: `src/app/(learner)/layout.tsx`
- Create: `src/app/(learner)/page.tsx`
- Create: `src/app/(learner)/globals.css`

**Step 1: Set up Tailwind CSS**

Create or update `postcss.config.mjs`:

```javascript
// postcss.config.mjs
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
}
```

**Step 2: Create the learner layout**

```tsx
// src/app/(learner)/layout.tsx
import React from 'react'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect } from 'next/navigation'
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
    redirect('/admin/login')
  }

  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen">
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
            <h1 className="text-xl font-semibold text-gray-900">Training Portal</h1>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">{user.name}</span>
              <a href="/admin/logout" className="text-sm text-gray-500 hover:text-gray-700">
                Sign out
              </a>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-8">{children}</main>
      </body>
    </html>
  )
}
```

**Step 3: Create the globals.css**

```css
/* src/app/(learner)/globals.css */
@import 'tailwindcss';
```

**Step 4: Create the learner dashboard page**

```tsx
// src/app/(learner)/page.tsx
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function LearnerDashboard() {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/admin/login')

  // Get enrollments for this user
  const enrollments = await payload.find({
    collection: 'enrollments',
    where: { user: { equals: user.id } },
    depth: 1,
    limit: 50,
  })

  // Get compliance assignments for this user
  const compliance = await payload.find({
    collection: 'compliance-assignments',
    where: {
      or: [
        { assignedUsers: { contains: user.id } },
        ...(user.department
          ? [{ assignedDepartment: { equals: typeof user.department === 'object' ? user.department.id : user.department } }]
          : []),
      ],
    },
    depth: 1,
    limit: 50,
  })

  const inProgress = enrollments.docs.filter((e) => e.status === 'in_progress')
  const notStarted = enrollments.docs.filter((e) => e.status === 'not_started')
  const completed = enrollments.docs.filter((e) => e.status === 'completed')
  const overdue = compliance.docs.filter((c) => c.status === 'overdue')

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">My Training Dashboard</h2>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">In Progress</p>
          <p className="text-2xl font-bold text-blue-600">{inProgress.length}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Not Started</p>
          <p className="text-2xl font-bold text-gray-600">{notStarted.length}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Completed</p>
          <p className="text-2xl font-bold text-green-600">{completed.length}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Overdue</p>
          <p className="text-2xl font-bold text-red-600">{overdue.length}</p>
        </div>
      </div>

      {/* Overdue Compliance */}
      {overdue.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-8">
          <h3 className="text-lg font-semibold text-red-800 mb-2">Overdue Training</h3>
          {overdue.map((item) => (
            <div key={item.id} className="flex items-center justify-between py-2">
              <span className="text-red-700">
                {typeof item.course === 'object' ? item.course.title : 'Course'}
              </span>
              <span className="text-sm text-red-500">
                Due: {new Date(item.deadline).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Current Courses */}
      <h3 className="text-lg font-semibold text-gray-900 mb-4">My Courses</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {enrollments.docs.map((enrollment) => {
          const course = typeof enrollment.course === 'object' ? enrollment.course : null
          if (!course) return null

          return (
            <Link
              key={enrollment.id}
              href={`/courses/${course.id}`}
              className="bg-white rounded-lg border hover:border-blue-300 transition-colors p-4 block"
            >
              <h4 className="font-medium text-gray-900 mb-2">{course.title}</h4>
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs px-2 py-1 rounded-full ${
                    enrollment.status === 'completed'
                      ? 'bg-green-100 text-green-700'
                      : enrollment.status === 'in_progress'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {enrollment.status === 'not_started'
                    ? 'Not Started'
                    : enrollment.status === 'in_progress'
                      ? 'In Progress'
                      : 'Completed'}
                </span>
                <span className="text-sm text-gray-500">{enrollment.progress}%</span>
              </div>
              {/* Progress bar */}
              <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all"
                  style={{ width: `${enrollment.progress}%` }}
                />
              </div>
            </Link>
          )
        })}
        {enrollments.docs.length === 0 && (
          <p className="text-gray-500 col-span-full">No courses assigned yet.</p>
        )}
      </div>
    </div>
  )
}
```

**Step 5: Verify the portal loads**

```bash
pnpm dev
```

Visit `http://localhost:3000/` — should show the learner dashboard (after logging in via `/admin/login`).

**Step 6: Commit**

```bash
git add src/app/'(learner)'/layout.tsx src/app/'(learner)'/page.tsx src/app/'(learner)'/globals.css postcss.config.mjs
git commit -m "feat: add learner portal layout and dashboard"
```

---

## Task 16: Learner Portal — Course Viewer

**Files:**
- Create: `src/app/(learner)/courses/[courseId]/page.tsx`
- Create: `src/app/(learner)/courses/[courseId]/lessons/[lessonId]/page.tsx`

**Step 1: Create course detail page**

```tsx
// src/app/(learner)/courses/[courseId]/page.tsx
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'

type Props = { params: Promise<{ courseId: string }> }

export default async function CoursePage({ params }: Props) {
  const { courseId } = await params
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/admin/login')

  // Verify enrollment
  const enrollments = await payload.find({
    collection: 'enrollments',
    where: {
      and: [
        { user: { equals: user.id } },
        { course: { equals: courseId } },
      ],
    },
    limit: 1,
  })

  if (enrollments.docs.length === 0) notFound()
  const enrollment = enrollments.docs[0]

  // Get course with modules
  const course = await payload.findByID({
    collection: 'courses',
    id: courseId,
    depth: 0,
  })

  // Get modules
  const modules = await payload.find({
    collection: 'modules',
    where: { course: { equals: courseId } },
    sort: 'order',
    limit: 100,
  })

  // Get lessons for each module
  const modulesWithLessons = await Promise.all(
    modules.docs.map(async (mod) => {
      const lessons = await payload.find({
        collection: 'lessons',
        where: { module: { equals: mod.id } },
        sort: 'order',
        limit: 100,
        depth: 0,
      })

      // Get progress for each lesson
      const lessonsWithProgress = await Promise.all(
        lessons.docs.map(async (lesson) => {
          const progress = await payload.find({
            collection: 'lesson-progress',
            where: {
              and: [
                { lesson: { equals: lesson.id } },
                { enrollment: { equals: enrollment.id } },
              ],
            },
            limit: 1,
          })
          return { ...lesson, progress: progress.docs[0] || null }
        })
      )

      return { ...mod, lessons: lessonsWithProgress }
    })
  )

  return (
    <div>
      <Link href="/" className="text-blue-600 hover:underline text-sm mb-4 block">
        &larr; Back to Dashboard
      </Link>

      <h2 className="text-2xl font-bold text-gray-900 mb-2">{course.title}</h2>
      {course.description && <p className="text-gray-600 mb-6">{course.description}</p>}

      {/* Progress bar */}
      <div className="bg-white rounded-lg border p-4 mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">Overall Progress</span>
          <span className="text-sm text-gray-500">{enrollment.progress}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className="bg-blue-600 h-3 rounded-full transition-all"
            style={{ width: `${enrollment.progress}%` }}
          />
        </div>
      </div>

      {/* Modules and lessons */}
      <div className="space-y-6">
        {modulesWithLessons.map((mod) => (
          <div key={mod.id} className="bg-white rounded-lg border">
            <div className="px-4 py-3 border-b bg-gray-50">
              <h3 className="font-semibold text-gray-900">{mod.title}</h3>
            </div>
            <ul>
              {mod.lessons.map((lesson: any) => (
                <li key={lesson.id} className="border-b last:border-b-0">
                  <Link
                    href={`/courses/${courseId}/lessons/${lesson.id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-gray-50"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg">
                        {lesson.type === 'video' ? '🎬' :
                         lesson.type === 'document' ? '📄' :
                         lesson.type === 'quiz' ? '📝' :
                         lesson.type === 'slide' ? '📊' : '📚'}
                      </span>
                      <span className="text-gray-900">{lesson.title}</span>
                    </div>
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        lesson.progress?.status === 'completed'
                          ? 'bg-green-100 text-green-700'
                          : lesson.progress?.status === 'in_progress'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {lesson.progress?.status === 'completed'
                        ? 'Done'
                        : lesson.progress?.status === 'in_progress'
                          ? 'In Progress'
                          : 'Not Started'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
```

**Step 2: Create lesson detail page**

```tsx
// src/app/(learner)/courses/[courseId]/lessons/[lessonId]/page.tsx
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { LessonContent } from './LessonContent'

type Props = { params: Promise<{ courseId: string; lessonId: string }> }

export default async function LessonPage({ params }: Props) {
  const { courseId, lessonId } = await params
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/admin/login')

  // Verify enrollment
  const enrollments = await payload.find({
    collection: 'enrollments',
    where: {
      and: [
        { user: { equals: user.id } },
        { course: { equals: courseId } },
      ],
    },
    limit: 1,
  })

  if (enrollments.docs.length === 0) notFound()
  const enrollment = enrollments.docs[0]

  // Get lesson
  const lesson = await payload.findByID({
    collection: 'lessons',
    id: lessonId,
    depth: 1,
  })

  if (!lesson) notFound()

  // Get existing progress
  const progressResult = await payload.find({
    collection: 'lesson-progress',
    where: {
      and: [
        { lesson: { equals: lessonId } },
        { enrollment: { equals: enrollment.id } },
      ],
    },
    limit: 1,
  })

  const progress = progressResult.docs[0] || null

  return (
    <div>
      <Link href={`/courses/${courseId}`} className="text-blue-600 hover:underline text-sm mb-4 block">
        &larr; Back to Course
      </Link>

      <h2 className="text-2xl font-bold text-gray-900 mb-6">{lesson.title}</h2>

      <LessonContent
        lesson={JSON.parse(JSON.stringify(lesson))}
        progress={progress ? JSON.parse(JSON.stringify(progress)) : null}
        enrollmentId={String(enrollment.id)}
        userId={String(user.id)}
        courseId={courseId}
      />
    </div>
  )
}
```

**Step 3: Create the client-side LessonContent component**

```tsx
// src/app/(learner)/courses/[courseId]/lessons/[lessonId]/LessonContent.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Props = {
  lesson: any
  progress: any
  enrollmentId: string
  userId: string
  courseId: string
}

export function LessonContent({ lesson, progress, enrollmentId, userId, courseId }: Props) {
  const router = useRouter()
  const [isCompleting, setIsCompleting] = useState(false)
  const isCompleted = progress?.status === 'completed'

  async function markComplete() {
    setIsCompleting(true)

    try {
      if (progress) {
        await fetch(`/api/lesson-progress/${progress.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'completed' }),
        })
      } else {
        await fetch('/api/lesson-progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: userId,
            lesson: lesson.id,
            enrollment: enrollmentId,
            status: 'completed',
          }),
        })
      }

      router.refresh()
    } catch (err) {
      console.error('Failed to mark complete:', err)
    } finally {
      setIsCompleting(false)
    }
  }

  return (
    <div className="bg-white rounded-lg border p-6">
      {/* Video content */}
      {lesson.type === 'video' && lesson.video && (
        <div className="mb-6">
          <video
            controls
            className="w-full rounded-lg"
            src={typeof lesson.video === 'object' ? lesson.video.url : ''}
          >
            Your browser does not support the video tag.
          </video>
        </div>
      )}

      {/* Document/Slide content */}
      {(lesson.type === 'document' || lesson.type === 'slide') && lesson.document && (
        <div className="mb-6">
          <a
            href={typeof lesson.document === 'object' ? lesson.document.url : '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            View Document
          </a>
        </div>
      )}

      {/* Rich text content */}
      {lesson.content && lesson.type !== 'quiz' && (
        <div className="prose max-w-none mb-6">
          {/* Payload Lexical rich text would need a renderer here */}
          <p className="text-gray-600">Rich text content would render here.</p>
        </div>
      )}

      {/* Quiz content — handled separately in Task 17 */}
      {lesson.type === 'quiz' && (
        <p className="text-gray-500 italic">Quiz interface (see Task 17)</p>
      )}

      {/* Mark Complete Button */}
      {!isCompleted && lesson.type !== 'quiz' && (
        <button
          onClick={markComplete}
          disabled={isCompleting}
          className="mt-4 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
        >
          {isCompleting ? 'Saving...' : 'Mark as Complete'}
        </button>
      )}

      {isCompleted && (
        <div className="mt-4 flex items-center gap-2 text-green-700">
          <span>Completed</span>
        </div>
      )}
    </div>
  )
}
```

**Step 4: Verify pages load in dev**

```bash
pnpm dev
```

**Step 5: Commit**

```bash
git add 'src/app/(learner)/courses'
git commit -m "feat: add course viewer and lesson pages for learner portal"
```

---

## Task 17: Learner Portal — Quiz Interface

**Files:**
- Create: `src/app/(learner)/courses/[courseId]/lessons/[lessonId]/QuizContent.tsx`
- Modify: `src/app/(learner)/courses/[courseId]/lessons/[lessonId]/LessonContent.tsx`

**Step 1: Create QuizContent component**

```tsx
// src/app/(learner)/courses/[courseId]/lessons/[lessonId]/QuizContent.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Props = {
  lesson: any
  progress: any
  enrollmentId: string
  userId: string
}

export function QuizContent({ lesson, progress, enrollmentId, userId }: Props) {
  const router = useRouter()
  const quiz = lesson.quiz
  const questions = quiz?.questions || []
  const maxAttempts = quiz?.maxAttempts || 3
  const passingScore = quiz?.passingScore || 70
  const currentAttempts = progress?.attempts || 0
  const canRetry = currentAttempts < maxAttempts && progress?.status !== 'completed'

  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submitted, setSubmitted] = useState(false)
  const [score, setScore] = useState<number | null>(progress?.quizScore ?? null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function selectAnswer(questionIndex: number, optionIndex: number) {
    if (submitted) return
    setAnswers((prev) => ({ ...prev, [questionIndex]: optionIndex }))
  }

  async function submitQuiz() {
    setIsSubmitting(true)

    // Calculate score
    let correct = 0
    questions.forEach((q: any, i: number) => {
      const selectedOption = q.options?.[answers[i]]
      if (selectedOption?.isCorrect) correct++
    })

    const calculatedScore = Math.round((correct / questions.length) * 100)
    setScore(calculatedScore)
    setSubmitted(true)

    const passed = calculatedScore >= passingScore

    try {
      if (progress) {
        await fetch(`/api/lesson-progress/${progress.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quizScore: calculatedScore,
            attempts: currentAttempts + 1,
            status: passed ? 'completed' : 'in_progress',
          }),
        })
      } else {
        await fetch('/api/lesson-progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: userId,
            lesson: lesson.id,
            enrollment: enrollmentId,
            quizScore: calculatedScore,
            attempts: 1,
            status: passed ? 'completed' : 'in_progress',
          }),
        })
      }

      router.refresh()
    } catch (err) {
      console.error('Failed to submit quiz:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  function retryQuiz() {
    setAnswers({})
    setSubmitted(false)
    setScore(null)
  }

  if (progress?.status === 'completed') {
    return (
      <div className="text-center py-8">
        <div className="text-green-600 text-4xl mb-2">Passed</div>
        <p className="text-gray-600">Score: {progress.quizScore}%</p>
        <p className="text-sm text-gray-500">Attempts: {progress.attempts}/{maxAttempts}</p>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-gray-500">
          Passing score: {passingScore}% | Attempts: {currentAttempts}/{maxAttempts}
        </p>
      </div>

      <div className="space-y-6">
        {questions.map((q: any, qIndex: number) => (
          <div key={qIndex} className="bg-gray-50 rounded-lg p-4">
            <p className="font-medium text-gray-900 mb-3">
              {qIndex + 1}. {q.questionText}
            </p>
            <div className="space-y-2">
              {q.options?.map((option: any, oIndex: number) => {
                const isSelected = answers[qIndex] === oIndex
                const showResult = submitted
                const isCorrect = option.isCorrect

                return (
                  <button
                    key={oIndex}
                    onClick={() => selectAnswer(qIndex, oIndex)}
                    disabled={submitted}
                    className={`w-full text-left px-4 py-2 rounded-lg border transition-colors ${
                      showResult && isCorrect
                        ? 'border-green-500 bg-green-50'
                        : showResult && isSelected && !isCorrect
                          ? 'border-red-500 bg-red-50'
                          : isSelected
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {option.text}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {!submitted && (
        <button
          onClick={submitQuiz}
          disabled={isSubmitting || Object.keys(answers).length !== questions.length}
          className="mt-6 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Submitting...' : 'Submit Quiz'}
        </button>
      )}

      {submitted && score !== null && (
        <div className={`mt-6 p-4 rounded-lg ${score >= passingScore ? 'bg-green-50' : 'bg-red-50'}`}>
          <p className={`text-lg font-semibold ${score >= passingScore ? 'text-green-700' : 'text-red-700'}`}>
            Score: {score}% — {score >= passingScore ? 'Passed!' : 'Not Passed'}
          </p>
          {score < passingScore && canRetry && (
            <button
              onClick={retryQuiz}
              className="mt-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50"
            >
              Try Again ({maxAttempts - currentAttempts - 1} attempts remaining)
            </button>
          )}
        </div>
      )}
    </div>
  )
}
```

**Step 2: Update LessonContent to use QuizContent**

In `src/app/(learner)/courses/[courseId]/lessons/[lessonId]/LessonContent.tsx`, replace the quiz placeholder:

```tsx
// Add import at top:
import { QuizContent } from './QuizContent'

// Replace the quiz section:
{lesson.type === 'quiz' && (
  <QuizContent
    lesson={lesson}
    progress={progress}
    enrollmentId={enrollmentId}
    userId={userId}
  />
)}
```

**Step 3: Verify in dev**

```bash
pnpm dev
```

**Step 4: Commit**

```bash
git add 'src/app/(learner)/courses'
git commit -m "feat: add quiz interface for learner portal"
```

---

## Task 18: Compliance Dashboard (Department Manager View)

**Files:**
- Create: `src/app/(learner)/compliance/page.tsx`

**Step 1: Create compliance overview page**

```tsx
// src/app/(learner)/compliance/page.tsx
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect } from 'next/navigation'

export default async function CompliancePage() {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/admin/login')

  // Only admins, training managers, and department managers can view
  const canView = ['admin', 'training_manager', 'department_manager'].includes(user.role)
  if (!canView) redirect('/')

  // Get compliance assignments
  let where: any = {}
  if (user.role === 'department_manager' && user.department) {
    const deptId = typeof user.department === 'object' ? user.department.id : user.department
    where = { assignedDepartment: { equals: deptId } }
  }

  const assignments = await payload.find({
    collection: 'compliance-assignments',
    where,
    depth: 1,
    limit: 100,
  })

  // For each assignment, check completion status of assigned users
  const assignmentsWithStatus = await Promise.all(
    assignments.docs.map(async (assignment) => {
      const assignedUserIds = (assignment.assignedUsers || []).map((u: any) =>
        typeof u === 'object' ? u.id : u
      )

      const courseId = typeof assignment.course === 'object' ? assignment.course.id : assignment.course

      // Get enrollments for these users in this course
      const enrollments = await payload.find({
        collection: 'enrollments',
        where: {
          and: [
            { course: { equals: courseId } },
            { user: { in: assignedUserIds } },
          ],
        },
        depth: 1,
        limit: 1000,
      })

      const completed = enrollments.docs.filter((e) => e.status === 'completed').length
      const total = assignedUserIds.length

      return {
        ...assignment,
        completedCount: completed,
        totalCount: total,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      }
    })
  )

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Compliance Dashboard</h2>

      <div className="bg-white rounded-lg border">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Course</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Deadline</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Status</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Completion</th>
            </tr>
          </thead>
          <tbody>
            {assignmentsWithStatus.map((item: any) => {
              const course = typeof item.course === 'object' ? item.course : null
              const isOverdue = new Date(item.deadline) < new Date() && item.status !== 'completed'

              return (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="px-4 py-3 text-gray-900">{course?.title || 'Unknown'}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {new Date(item.deadline).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        isOverdue
                          ? 'bg-red-100 text-red-700'
                          : item.status === 'completed'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-yellow-100 text-yellow-700'
                      }`}
                    >
                      {isOverdue ? 'Overdue' : item.status === 'completed' ? 'Completed' : 'Pending'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-24 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{ width: `${item.completionRate}%` }}
                        />
                      </div>
                      <span className="text-sm text-gray-500">
                        {item.completedCount}/{item.totalCount}
                      </span>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
```

**Step 2: Add navigation link to layout**

In `src/app/(learner)/layout.tsx`, add a link to the compliance page in the header for appropriate roles. Add after the "Training Portal" h1:

```tsx
<nav className="flex items-center gap-4">
  <a href="/" className="text-sm text-gray-600 hover:text-gray-900">Dashboard</a>
  <a href="/compliance" className="text-sm text-gray-600 hover:text-gray-900">Compliance</a>
</nav>
```

**Step 3: Verify in dev**

```bash
pnpm dev
```

**Step 4: Commit**

```bash
git add 'src/app/(learner)/compliance' 'src/app/(learner)/layout.tsx'
git commit -m "feat: add compliance dashboard for managers"
```

---

## Task 19: Integration Test Suite

**Files:**
- Create: `src/tests/workflow.test.ts`

**Step 1: Write end-to-end workflow test**

This test covers the full happy path: create course → enroll learner → complete lessons → verify progress → verify certificate eligibility.

```typescript
// src/tests/workflow.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '../payload-test.config'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
}, 90000)

afterAll(async () => {
  await payload.destroy()
})

describe('Full training workflow', () => {
  let instructor: any
  let learner: any
  let trainingManager: any
  let course: any
  let module1: any
  let lesson1: any
  let lesson2: any
  let enrollment: any

  it('step 1: setup users', async () => {
    instructor = await payload.create({
      collection: 'users',
      data: { email: 'wf-inst@test.com', password: 'test-pw-123', name: 'Instructor', role: 'instructor' },
    })
    learner = await payload.create({
      collection: 'users',
      data: { email: 'wf-learn@test.com', password: 'test-pw-123', name: 'Learner', role: 'learner' },
    })
    trainingManager = await payload.create({
      collection: 'users',
      data: { email: 'wf-tm@test.com', password: 'test-pw-123', name: 'TM', role: 'training_manager' },
    })

    expect(instructor.role).toBe('instructor')
    expect(learner.role).toBe('learner')
    expect(trainingManager.role).toBe('training_manager')
  })

  it('step 2: instructor creates a course with lessons', async () => {
    course = await payload.create({
      collection: 'courses',
      data: { title: 'Workflow Test Course', createdBy: instructor.id },
    })
    module1 = await payload.create({
      collection: 'modules',
      data: { title: 'Module 1', course: course.id, order: 1 },
    })
    lesson1 = await payload.create({
      collection: 'lessons',
      data: { title: 'Lesson 1', module: module1.id, type: 'document', order: 1 },
    })
    lesson2 = await payload.create({
      collection: 'lessons',
      data: { title: 'Lesson 2', module: module1.id, type: 'document', order: 2 },
    })

    expect(course.title).toBe('Workflow Test Course')
    expect(lesson1.module).toBe(module1.id)
  })

  it('step 3: training manager enrolls the learner', async () => {
    enrollment = await payload.create({
      collection: 'enrollments',
      data: {
        user: learner.id,
        course: course.id,
        enrolledBy: trainingManager.id,
      },
    })

    expect(enrollment.status).toBe('not_started')
    expect(enrollment.progress).toBe(0)
  })

  it('step 4: learner completes first lesson — progress should be 50%', async () => {
    await payload.create({
      collection: 'lesson-progress',
      data: {
        user: learner.id,
        lesson: lesson1.id,
        enrollment: enrollment.id,
        status: 'completed',
      },
    })

    const updated = await payload.findByID({ collection: 'enrollments', id: enrollment.id })
    expect(updated.progress).toBe(50)
    expect(updated.status).toBe('in_progress')
  })

  it('step 5: learner completes second lesson — progress should be 100%', async () => {
    await payload.create({
      collection: 'lesson-progress',
      data: {
        user: learner.id,
        lesson: lesson2.id,
        enrollment: enrollment.id,
        status: 'completed',
      },
    })

    const updated = await payload.findByID({ collection: 'enrollments', id: enrollment.id })
    expect(updated.progress).toBe(100)
    expect(updated.status).toBe('completed')
    expect(updated.completedAt).toBeDefined()
  })

  it('step 6: learner cannot create courses', async () => {
    await expect(
      payload.create({
        collection: 'courses',
        data: { title: 'Unauthorized', createdBy: learner.id },
        overrideAccess: false,
        user: learner,
      })
    ).rejects.toThrow()
  })
})
```

**Step 2: Run the full test suite**

```bash
pnpm test:run
```

Expected: ALL PASS

**Step 3: Commit**

```bash
git add src/tests/workflow.test.ts
git commit -m "test: add full training workflow integration test"
```

---

## Task 20: Final Verification and Cleanup

**Files:**
- Verify: all configs are consistent
- Verify: dev server starts
- Verify: all tests pass

**Step 1: Ensure `payload-test.config.ts` has all collections**

```typescript
collections: [
  Users,
  Departments,
  Media,
  Courses,
  Modules,
  Lessons,
  Enrollments,
  LessonProgress,
  ComplianceAssignments,
  Certificates,
],
```

**Step 2: Ensure `payload.config.ts` has all collections**

Same list as above.

**Step 3: Run all tests**

```bash
pnpm test:run
```

Expected: ALL PASS

**Step 4: Run dev server and verify admin panel**

```bash
pnpm dev
```

- Visit `/admin` — should show all collections grouped under Admin, Content, and Training
- Visit `/` — should show the learner dashboard
- Visit `/compliance` — should show compliance dashboard

**Step 5: Final commit**

```bash
git add -A
git commit -m "chore: final cleanup and verify all collections registered"
```

---

## Summary

| Task | Description | Tests |
|------|-------------|-------|
| 1 | Project scaffolding | Manual verification |
| 2 | Vitest configuration | Setup only |
| 3 | Users with roles | `users.test.ts` |
| 4 | Departments | `departments.test.ts` |
| 5 | Media collection | Manual verification |
| 6 | Courses | `courses.test.ts` |
| 7 | Modules | Manual verification |
| 8 | Lessons with quiz builder | Manual verification |
| 9 | Enrollments | `enrollments.test.ts` |
| 10 | Lesson Progress | Manual verification |
| 11 | Compliance Assignments | `compliance.test.ts` |
| 12 | Certificates | Manual verification |
| 13 | Progress calculation hook | `calculateProgress.test.ts` |
| 14 | Bulk enrollment endpoint | `bulkEnroll.test.ts` |
| 15 | Learner dashboard | Manual verification |
| 16 | Course viewer + lesson pages | Manual verification |
| 17 | Quiz interface | Manual verification |
| 18 | Compliance dashboard | Manual verification |
| 19 | Full workflow integration test | `workflow.test.ts` |
| 20 | Final verification | All tests pass |

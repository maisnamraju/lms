import { buildConfig } from 'payload'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import sharp from 'sharp'
import path from 'path'
import { fileURLToPath } from 'url'
import { Users } from './collections/Users'
import { Departments } from './collections/Departments'
import { Media } from './collections/Media'
import { Courses } from './collections/Courses'
import { Modules } from './collections/Modules'
import { Lessons } from './collections/Lessons'
import { Enrollments } from './collections/Enrollments'
import { LessonProgress } from './collections/LessonProgress'
import { ComplianceAssignments } from './collections/ComplianceAssignments'
import { Certificates } from './collections/Certificates'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  db: sqliteAdapter({
    client: { url: 'file:./test.db' },
    push: true,
  }),
  editor: lexicalEditor(),
  secret: 'test-secret-that-is-at-least-32-chars-long',
  collections: [Users, Departments, Media, Courses, Modules, Lessons, Enrollments, LessonProgress, ComplianceAssignments, Certificates],
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  admin: {
    disabled: true,
  },
})

import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import sharp from 'sharp'
import { s3Storage } from '@payloadcms/storage-s3'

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
import { AccessRequests } from './collections/AccessRequests'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    components: {
      afterNavLinks: ['@/components/AdminLogoutButton'],
    },
  },
  editor: lexicalEditor(),
  collections: [Users, Departments, Media, Courses, Modules, Lessons, Enrollments, LessonProgress, ComplianceAssignments, Certificates, AccessRequests],
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
  }),
  sharp,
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
  onInit: async (payload) => {
    if (process.env.SEED_DB === 'true') {
      const { seed } = await import('./seed')
      await seed(payload)
    }
  },
})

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
  it('should create an enrollment with default status', async () => {
    const enrollment = await payload.create({
      collection: 'enrollments',
      data: { user: learner.id, course: course.id, enrolledBy: instructor.id },
    })
    expect(enrollment.status).toBe('not_started')
    expect(enrollment.progress).toBe(0)
  })

  it('should not allow learners to create enrollments', async () => {
    await expect(
      payload.create({
        collection: 'enrollments',
        data: { user: learner.id, course: course.id, enrolledBy: learner.id },
        overrideAccess: false,
        user: learner,
      })
    ).rejects.toThrow()
  })
})

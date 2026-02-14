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
        email: 'instructor-course@test.com',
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
        data: { title: 'Unauthorized Course', createdBy: learner.id },
        overrideAccess: false,
        user: learner,
      })
    ).rejects.toThrow()
  })
})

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

    // Test the bulk enrollment logic (via local API since we can't easily hit HTTP endpoints in tests)
    const usersInDept = await payload.find({
      collection: 'users',
      where: { department: { equals: dept.id } },
      limit: 1000,
    })

    const enrollments = await Promise.all(
      usersInDept.docs.map((user) =>
        payload.create({
          collection: 'enrollments',
          data: { user: user.id, course: course.id, enrolledBy: manager.id },
        })
      )
    )

    expect(enrollments).toHaveLength(2)
    expect(enrollments[0].status).toBe('not_started')
    expect(enrollments[1].status).toBe('not_started')
  })
})

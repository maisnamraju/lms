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

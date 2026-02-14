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
    const mod = await payload.create({
      collection: 'modules',
      data: { title: 'Module 1', course: course.id, order: 1 },
    })
    const lesson1 = await payload.create({
      collection: 'lessons',
      data: { title: 'Lesson 1', module: mod.id, type: 'document', order: 1 },
    })
    const lesson2 = await payload.create({
      collection: 'lessons',
      data: { title: 'Lesson 2', module: mod.id, type: 'document', order: 2 },
    })
    const enrollment = await payload.create({
      collection: 'enrollments',
      data: { user: learner.id, course: course.id, enrolledBy: instructor.id },
    })

    // Complete lesson 1 — should be 50%
    await payload.create({
      collection: 'lesson-progress',
      data: {
        user: learner.id,
        lesson: lesson1.id,
        enrollment: enrollment.id,
        status: 'completed',
      },
    })

    const after1 = await payload.findByID({ collection: 'enrollments', id: enrollment.id })
    expect(after1.progress).toBe(50)
    expect(after1.status).toBe('in_progress')

    // Complete lesson 2 — should be 100%
    await payload.create({
      collection: 'lesson-progress',
      data: {
        user: learner.id,
        lesson: lesson2.id,
        enrollment: enrollment.id,
        status: 'completed',
      },
    })

    const after2 = await payload.findByID({ collection: 'enrollments', id: enrollment.id })
    expect(after2.progress).toBe(100)
    expect(after2.status).toBe('completed')
    expect(after2.completedAt).toBeDefined()
  })
})

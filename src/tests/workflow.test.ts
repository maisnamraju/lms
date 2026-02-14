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
  })

  it('step 3: training manager enrolls the learner', async () => {
    enrollment = await payload.create({
      collection: 'enrollments',
      data: { user: learner.id, course: course.id, enrolledBy: trainingManager.id },
    })

    expect(enrollment.status).toBe('not_started')
    expect(enrollment.progress).toBe(0)
  })

  it('step 4: learner completes first lesson — progress should be 50%', async () => {
    await payload.create({
      collection: 'lesson-progress',
      data: { user: learner.id, lesson: lesson1.id, enrollment: enrollment.id, status: 'completed' },
    })

    const updated = await payload.findByID({ collection: 'enrollments', id: enrollment.id })
    expect(updated.progress).toBe(50)
    expect(updated.status).toBe('in_progress')
  })

  it('step 5: learner completes second lesson — progress should be 100%', async () => {
    await payload.create({
      collection: 'lesson-progress',
      data: { user: learner.id, lesson: lesson2.id, enrollment: enrollment.id, status: 'completed' },
    })

    const updated = await payload.findByID({ collection: 'enrollments', id: enrollment.id })
    expect(updated.progress).toBe(100)
    expect(updated.status).toBe('completed')
    expect(updated.completedAt).toBeDefined()
  })

  it('step 6: learner cannot create courses (access control)', async () => {
    await expect(
      payload.create({
        collection: 'courses',
        data: { title: 'Unauthorized', createdBy: learner.id },
        overrideAccess: false,
        user: learner,
      })
    ).rejects.toThrow()
  })

  it('step 7: training manager can create compliance assignment', async () => {
    const assignment = await payload.create({
      collection: 'compliance-assignments',
      data: {
        course: course.id,
        assignedUsers: [learner.id],
        deadline: '2026-12-31',
        isRequired: true,
        assignedBy: trainingManager.id,
      },
    })

    expect(assignment.status).toBe('pending')
    expect(assignment.isRequired).toBe(true)
  })

  it('step 8: certificate can be issued after course completion', async () => {
    const cert = await payload.create({
      collection: 'certificates',
      data: {
        user: learner.id,
        course: course.id,
        issuedAt: new Date().toISOString(),
        certificateNumber: 'CERT-001',
      },
    })

    expect(cert.certificateNumber).toBe('CERT-001')
  })
})

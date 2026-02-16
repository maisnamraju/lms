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

  it('should support all configured roles', async () => {
    const roles: Array<'admin' | 'training_manager' | 'instructor' | 'course_creator' | 'department_manager' | 'learner'> = [
      'admin',
      'training_manager',
      'instructor',
      'course_creator',
      'department_manager',
      'learner',
    ]
    for (const role of roles) {
      const user = await payload.create({
        collection: 'users',
        data: {
          email: `${role}-all@test.com`,
          password: 'test-password-123',
          name: `Test ${role}`,
          role,
        },
      })
      expect(user.role).toBe(role)
    }
  })
})

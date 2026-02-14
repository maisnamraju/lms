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
    const managerId = typeof dept.manager === 'object' ? dept.manager.id : dept.manager
    expect(managerId).toBe(manager.id)
  })

  it('should assign a user to a department', async () => {
    const dept = await payload.create({
      collection: 'departments',
      data: { name: 'Marketing' },
    })
    const user = await payload.create({
      collection: 'users',
      data: {
        email: 'marketing-user@test.com',
        password: 'test-password-123',
        name: 'Marketing User',
        role: 'learner',
        department: dept.id,
      },
    })
    const departmentId = typeof user.department === 'object' ? user.department.id : user.department
    expect(departmentId).toBe(dept.id)
  })
})

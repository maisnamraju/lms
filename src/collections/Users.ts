import type { CollectionConfig } from 'payload'
import { checkRole, isLearnerHidden } from '../access'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role'],
    group: 'Admin',
    hidden: isLearnerHidden,
  },
  auth: true,
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager', 'instructor', 'course_creator', 'department_manager'], user)) return true
      return { id: { equals: user.id } }
    },
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'learner',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Training Manager', value: 'training_manager' },
        { label: 'Instructor', value: 'instructor' },
        { label: 'Course Creator', value: 'course_creator' },
        { label: 'Department Manager', value: 'department_manager' },
        { label: 'Learner', value: 'learner' },
      ],
      access: {
        update: ({ req: { user } }) => user?.role === 'admin',
      },
    },
    {
      name: 'department',
      type: 'relationship',
      relationTo: 'departments',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'manager',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
      },
    },
  ],
}

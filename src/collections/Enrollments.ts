import type { CollectionConfig } from 'payload'
import { isAdmin, isAdminOrTrainingManager, checkRole, isLearnerHidden } from '../access'
import { bulkEnrollEndpoint } from '../endpoints/bulkEnroll'

export const Enrollments: CollectionConfig = {
  slug: 'enrollments',
  admin: {
    defaultColumns: ['user', 'course', 'status', 'progress', 'createdAt'],
    group: 'Training',
    hidden: isLearnerHidden,
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      return { user: { equals: user.id } }
    },
    create: isAdminOrTrainingManager,
    update: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      return { user: { equals: user.id } }
    },
    delete: isAdmin,
  },
  endpoints: [bulkEnrollEndpoint],
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'course', type: 'relationship', relationTo: 'courses', required: true, index: true },
    { name: 'enrolledBy', type: 'relationship', relationTo: 'users', required: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'not_started',
      options: [
        { label: 'Not Started', value: 'not_started' },
        { label: 'In Progress', value: 'in_progress' },
        { label: 'Completed', value: 'completed' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'progress',
      type: 'number',
      defaultValue: 0,
      min: 0,
      max: 100,
      admin: { description: 'Completion percentage', position: 'sidebar' },
    },
    { name: 'completedAt', type: 'date', admin: { position: 'sidebar' } },
  ],
  timestamps: true,
}

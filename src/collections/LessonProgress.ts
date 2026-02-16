import type { CollectionConfig } from 'payload'
import { checkRole, isLearnerHidden } from '../access'
import { calculateProgress } from '../hooks/calculateProgress'

export const LessonProgress: CollectionConfig = {
  slug: 'lesson-progress',
  admin: {
    defaultColumns: ['user', 'lesson', 'status', 'quizScore'],
    group: 'Training',
    hidden: isLearnerHidden,
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      return { user: { equals: user.id } }
    },
    create: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      return { user: { equals: user.id } }
    },
    delete: ({ req: { user } }) => checkRole(['admin'], user),
  },
  hooks: {
    afterChange: [calculateProgress],
  },
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'lesson', type: 'relationship', relationTo: 'lessons', required: true, index: true },
    { name: 'enrollment', type: 'relationship', relationTo: 'enrollments', required: true, index: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'not_started',
      options: [
        { label: 'Not Started', value: 'not_started' },
        { label: 'In Progress', value: 'in_progress' },
        { label: 'Completed', value: 'completed' },
      ],
    },
    { name: 'quizScore', type: 'number', min: 0, max: 100 },
    { name: 'attempts', type: 'number', defaultValue: 0 },
    { name: 'timeSpent', type: 'number', defaultValue: 0, admin: { description: 'Time spent in seconds' } },
  ],
  timestamps: true,
}

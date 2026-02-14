import type { CollectionConfig } from 'payload'
import {
  isAdminOrTrainingManagerOrInstructor,
  isAdminOrTrainingManager,
  isAuthenticated,
} from '../access'

export const Modules: CollectionConfig = {
  slug: 'modules',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'course', 'order'],
    group: 'Content',
  },
  access: {
    read: isAuthenticated,
    create: isAdminOrTrainingManagerOrInstructor,
    update: isAdminOrTrainingManagerOrInstructor,
    delete: isAdminOrTrainingManager,
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'course', type: 'relationship', relationTo: 'courses', required: true },
    {
      name: 'order',
      type: 'number',
      required: true,
      defaultValue: 0,
      admin: { position: 'sidebar' },
    },
    {
      name: 'lessons',
      type: 'join',
      collection: 'lessons',
      on: 'module',
      defaultSort: 'order',
    },
  ],
}

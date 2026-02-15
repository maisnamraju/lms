import type { CollectionConfig } from 'payload'
import {
  isAdminOrTrainingManager,
  isAdminOrTrainingManagerOrInstructor,
} from '../access'

export const Courses: CollectionConfig = {
  slug: 'courses',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', '_status', 'createdBy'],
    group: 'Content',
    preview: (doc) => {
      const baseUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
      return `${baseUrl}/preview?url=${encodeURIComponent(`/courses/${doc.id}`)}&secret=${process.env.PREVIEW_SECRET}`
    },
    livePreview: {
      url: ({ data }) => {
        const baseUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
        return `${baseUrl}/courses/${data.id}`
      },
    },
  },
  access: {
    read: () => true,
    create: isAdminOrTrainingManagerOrInstructor,
    update: ({ req: { user } }) => {
      if (!user) return false
      if (['admin', 'training_manager'].includes(user.role)) return true
      return { createdBy: { equals: user.id } }
    },
    delete: isAdminOrTrainingManager,
  },
  versions: {
    drafts: true,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'category',
      type: 'select',
      options: [
        { label: 'Onboarding', value: 'onboarding' },
        { label: 'Compliance', value: 'compliance' },
        { label: 'Technical', value: 'technical' },
        { label: 'Leadership', value: 'leadership' },
        { label: 'Safety', value: 'safety' },
        { label: 'Other', value: 'other' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'estimatedDuration',
      type: 'number',
      admin: { description: 'Estimated duration in minutes', position: 'sidebar' },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'modules',
      type: 'join',
      collection: 'modules',
      on: 'course',
      defaultSort: 'order',
    },
  ],
}

import type { CollectionConfig } from 'payload'
import {
  isAdminOrTrainingManagerOrInstructor,
  isAdminOrTrainingManager,
  isAuthenticated,
} from '../access'

export const Lessons: CollectionConfig = {
  slug: 'lessons',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'type', 'module', 'order'],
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
    { name: 'module', type: 'relationship', relationTo: 'modules', required: true },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Video', value: 'video' },
        { label: 'Document', value: 'document' },
        { label: 'Slide', value: 'slide' },
        { label: 'Quiz', value: 'quiz' },
        { label: 'Interactive', value: 'interactive' },
      ],
    },
    {
      name: 'content',
      type: 'richText',
      admin: { condition: (data) => data?.type !== 'quiz' && data?.type !== 'video' },
    },
    {
      name: 'video',
      type: 'upload',
      relationTo: 'media',
      admin: { condition: (data) => data?.type === 'video' },
    },
    {
      name: 'document',
      type: 'upload',
      relationTo: 'media',
      admin: { condition: (data) => data?.type === 'document' || data?.type === 'slide' },
    },
    {
      name: 'quiz',
      type: 'group',
      admin: { condition: (data) => data?.type === 'quiz' },
      fields: [
        {
          name: 'passingScore',
          type: 'number',
          required: true,
          defaultValue: 70,
          min: 0,
          max: 100,
          admin: { description: 'Minimum percentage to pass' },
        },
        {
          name: 'maxAttempts',
          type: 'number',
          defaultValue: 3,
          min: 1,
        },
        {
          name: 'questions',
          type: 'array',
          required: true,
          minRows: 1,
          fields: [
            { name: 'questionText', type: 'text', required: true },
            {
              name: 'questionType',
              type: 'select',
              required: true,
              options: [
                { label: 'Multiple Choice', value: 'multiple_choice' },
                { label: 'True/False', value: 'true_false' },
              ],
            },
            {
              name: 'options',
              type: 'array',
              required: true,
              minRows: 2,
              fields: [
                { name: 'text', type: 'text', required: true },
                { name: 'isCorrect', type: 'checkbox', defaultValue: false },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'duration',
      type: 'number',
      admin: { description: 'Duration in minutes', position: 'sidebar' },
    },
    {
      name: 'order',
      type: 'number',
      required: true,
      defaultValue: 0,
      admin: { position: 'sidebar' },
    },
  ],
}

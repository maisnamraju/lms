import type { CollectionConfig } from 'payload'
import { isAdminOrTrainingManager, isLearnerHidden } from '../access'

export const AccessRequests: CollectionConfig = {
  slug: 'access-requests',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'status', 'createdAt'],
    group: 'Admin',
    hidden: isLearnerHidden,
  },
  access: {
    create: () => true,
    read: isAdminOrTrainingManager,
    update: isAdminOrTrainingManager,
    delete: isAdminOrTrainingManager,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'email',
      type: 'email',
      required: true,
    },
    {
      name: 'department',
      type: 'text',
    },
    {
      name: 'reason',
      type: 'textarea',
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Rejected', value: 'rejected' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
  timestamps: true,
}

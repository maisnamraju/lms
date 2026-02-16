import type { CollectionConfig } from 'payload'
import { checkRole, isLearnerHidden } from '../access'

export const Certificates: CollectionConfig = {
  slug: 'certificates',
  admin: {
    defaultColumns: ['user', 'course', 'issuedAt'],
    group: 'Training',
    hidden: isLearnerHidden,
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      return { user: { equals: user.id } }
    },
    create: ({ req: { user } }) => checkRole(['admin', 'training_manager'], user),
    update: ({ req: { user } }) => checkRole(['admin'], user),
    delete: ({ req: { user } }) => checkRole(['admin'], user),
  },
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'course', type: 'relationship', relationTo: 'courses', required: true },
    { name: 'issuedAt', type: 'date', required: true },
    { name: 'certificateNumber', type: 'text', unique: true },
  ],
  timestamps: true,
}

import type { CollectionConfig } from 'payload'
import { isAdmin, isAdminOrTrainingManager, isNotLearner, isLearnerHidden } from '../access'

export const Departments: CollectionConfig = {
  slug: 'departments',
  admin: {
    useAsTitle: 'name',
    group: 'Admin',
    hidden: isLearnerHidden,
  },
  access: {
    read: isNotLearner,
    create: isAdmin,
    update: isAdminOrTrainingManager,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'manager',
      type: 'relationship',
      relationTo: 'users',
    },
  ],
}

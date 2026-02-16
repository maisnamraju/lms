import type { CollectionConfig } from 'payload'
import { isAdminOrTrainingManager, checkRole, isLearnerHidden } from '../access'

export const ComplianceAssignments: CollectionConfig = {
  slug: 'compliance-assignments',
  admin: {
    defaultColumns: ['course', 'deadline', 'status', 'isRequired'],
    group: 'Training',
    hidden: isLearnerHidden,
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (checkRole(['admin', 'training_manager'], user)) return true
      if (user.role === 'department_manager') return true
      return { assignedUsers: { contains: user.id } }
    },
    create: isAdminOrTrainingManager,
    update: isAdminOrTrainingManager,
    delete: isAdminOrTrainingManager,
  },
  fields: [
    { name: 'course', type: 'relationship', relationTo: 'courses', required: true },
    { name: 'assignedUsers', type: 'relationship', relationTo: 'users', hasMany: true },
    { name: 'assignedDepartment', type: 'relationship', relationTo: 'departments' },
    { name: 'deadline', type: 'date', required: true },
    { name: 'isRequired', type: 'checkbox', defaultValue: true },
    { name: 'assignedBy', type: 'relationship', relationTo: 'users', required: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Overdue', value: 'overdue' },
        { label: 'Completed', value: 'completed' },
      ],
    },
  ],
  timestamps: true,
}

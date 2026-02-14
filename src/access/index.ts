import type { Access, FieldAccess } from 'payload'

export type Role = 'admin' | 'training_manager' | 'instructor' | 'department_manager' | 'learner'

export const checkRole = (roles: Role[], user: any): boolean => {
  if (!user) return false
  return roles.includes(user.role)
}

export const isAdmin: Access = ({ req: { user } }) => {
  return checkRole(['admin'], user)
}

export const isAdminOrTrainingManager: Access = ({ req: { user } }) => {
  return checkRole(['admin', 'training_manager'], user)
}

export const isAdminOrTrainingManagerOrInstructor: Access = ({ req: { user } }) => {
  return checkRole(['admin', 'training_manager', 'instructor'], user)
}

export const isAuthenticated: Access = ({ req: { user } }) => {
  return Boolean(user)
}

export const isAdminFieldAccess: FieldAccess = ({ req: { user } }) => {
  return checkRole(['admin'], user)
}

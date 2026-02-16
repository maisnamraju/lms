import React from 'react'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import './globals.css'

export const metadata = {
  title: 'Training Portal',
  description: 'Corporate Training LMS',
}

export default async function LearnerLayout({ children }: { children: React.ReactNode }) {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) {
    redirect('/login')
  }

  const initials = user.name
    ? user.name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?'

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-surface min-h-screen" suppressHydrationWarning>
        <header className="sticky top-0 z-50 bg-white border-b border-border">
          <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
            <div className="flex items-center gap-8">
              <Link href="/dashboard" className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.718 50.718 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342" />
                  </svg>
                </div>
                <span className="text-base font-semibold text-text-heading">Training Portal</span>
              </Link>
              <nav className="flex items-center">
                <Link href="/dashboard" className="text-sm font-medium text-text-muted hover:text-text-heading px-3 py-1.5 rounded-md hover:bg-slate-50 transition-colors">
                  Dashboard
                </Link>
                {['admin', 'training_manager', 'department_manager'].includes(user.role) && (
                  <Link href="/compliance" className="text-sm font-medium text-text-muted hover:text-text-heading px-3 py-1.5 rounded-md hover:bg-slate-50 transition-colors">
                    Compliance
                  </Link>
                )}
              </nav>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center border border-primary-100">
                <span className="text-xs font-semibold text-primary">{initials}</span>
              </div>
              <span className="text-sm font-medium text-text-body hidden sm:block">{user.name}</span>
              <Link
                href="/admin/logout"
                className="text-xs font-medium px-3 py-1.5 rounded-md border border-border text-text-muted hover:text-text-body hover:bg-slate-50 transition-colors ml-2"
              >
                Sign out
              </Link>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-6 py-8">{children}</main>
      </body>
    </html>
  )
}

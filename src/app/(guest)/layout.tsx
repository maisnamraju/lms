import React from 'react'
import Link from 'next/link'
import './globals.css'

export const metadata = {
  title: 'Training Portal',
  description: 'Browse our corporate training courses',
}

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white min-h-screen text-gray-900 antialiased">
        <header className="border-b border-gray-100">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
            <Link href="/" className="text-lg font-medium tracking-tight">
              Training Portal
            </Link>
            <nav className="flex items-center gap-3">
              <Link
                href="/admin/login"
                className="text-sm text-gray-500 hover:text-gray-900 transition-colors"
              >
                Login
              </Link>
              <Link
                href="/request-access"
                className="text-sm px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
              >
                Request Access
              </Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="border-t border-gray-100 mt-auto">
          <div className="max-w-6xl mx-auto px-6 py-8 flex items-center justify-between text-sm text-gray-400">
            <span>Training Portal</span>
            <div className="flex items-center gap-4">
              <Link href="/admin/login" className="hover:text-gray-600 transition-colors">Login</Link>
              <Link href="/request-access" className="hover:text-gray-600 transition-colors">Request Access</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  )
}

import React from 'react'

export const metadata = {
  title: 'Corporate Training LMS',
  description: 'Learning Management System for corporate training',
}

export default function FrontendLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

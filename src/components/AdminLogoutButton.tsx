'use client'

import React from 'react'
import { useRouter } from 'next/navigation'

const AdminLogoutButton: React.FC = () => {
  const router = useRouter()

  const handleLogout = async () => {
    try {
      await fetch('/api/users/logout', { method: 'POST', credentials: 'include' })
      router.push('/login')
    } catch {
      router.push('/login')
    }
  }

  return (
    <button
      onClick={handleLogout}
      type="button"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        width: '100%',
        padding: '8px 16px',
        margin: '8px 0',
        background: 'none',
        border: 'none',
        color: 'var(--theme-text)',
        cursor: 'pointer',
        fontSize: '13px',
        borderRadius: '4px',
        transition: 'background 0.15s',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--theme-elevation-100)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
    >
      <LogOutIcon />
      Log out
    </button>
  )
}

const LogOutIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
)

export default AdminLogoutButton

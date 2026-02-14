/* THIS FILE WAS GENERATED AUTOMATICALLY BY PAYLOAD. */
import configPromise from '@payload-config'
import '@payloadcms/next/css'
import type { ServerFunctionClient } from 'payload'
import React from 'react'

import { RootLayout } from '@payloadcms/next/layouts'

import './custom.scss'

type Args = {
  children: React.ReactNode
}

const serverFunction: ServerFunctionClient = async function (args) {
  'use server'
  const { default: serverFunctionHandler } = await import('@payloadcms/next/utilities')
  return serverFunctionHandler({ ...args, configPromise, importMap })
}

import { importMap } from './admin/importMap'

const Layout = ({ children }: Args) => (
  <RootLayout config={configPromise} importMap={importMap} serverFunction={serverFunction}>
    {children}
  </RootLayout>
)

export default Layout

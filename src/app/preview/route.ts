import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { type NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const secret = request.nextUrl.searchParams.get('secret')
  const url = request.nextUrl.searchParams.get('url')

  if (secret !== process.env.PREVIEW_SECRET) {
    return new Response('Invalid secret', { status: 401 })
  }

  if (!url) {
    return new Response('Missing url parameter', { status: 400 })
  }

  const draft = await draftMode()
  draft.enable()

  redirect(url)
}

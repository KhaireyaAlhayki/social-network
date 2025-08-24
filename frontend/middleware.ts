import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Pass-through middleware: let Next.js handle all routes normally on port 3000
export function middleware(_request: NextRequest) {
  return NextResponse.next()
}

// No paths matched explicitly (effectively disables this middleware)
export const config = {
  matcher: [],
}

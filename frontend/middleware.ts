import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Minimal, isolated middleware: only affects /dashboard/*
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Only handle dashboard paths
  if (!pathname.startsWith('/dashboard')) {
    return NextResponse.next()
  }

  // Exact /dashboard -> allow
  const rest = pathname.replace(/^\/dashboard\/?/, '')
  if (rest === '') {
    return NextResponse.next()
  }

  // Validate slug structure: exactly one segment and in allowed set
  const segments = rest.split('/').filter(Boolean)
  const allowed = new Set(['people', 'groups', 'profile'])

  const isValid = segments.length === 1 && allowed.has(segments[0])
  if (isValid) {
    return NextResponse.next()
  }

  // Return a styled 404 HTML response (no impact on components)
  const html = `<!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>404 • Not Found</title>
    <style>
      :root { color-scheme: light dark; }
      body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; background:#f7f6f4; color:#0f172a; display:flex; min-height:100vh; }
      .wrap { margin:auto; padding:48px 24px; }
      .section { position:relative; width:100%; max-width:720px; margin-inline:auto; }
      .card { position:relative; overflow:hidden; background:#ffffff; border-radius:22px; box-shadow: 0 30px 80px -30px rgba(0,0,0,0.35), 0 10px 20px rgba(0,0,0,0.06); padding:40px; border:1px solid #eef2ff; text-align:center; }
      .blob { position:absolute; border-radius:9999px; filter: blur(28px); opacity:.7; }
      .blob.blob-1 { top:-16px; right:-16px; width:140px; height:140px; background:linear-gradient(135deg, rgba(59,130,246,0.25), rgba(236,72,153,0.25)); }
      .blob.blob-2 { bottom:-16px; left:-16px; width:110px; height:110px; background:linear-gradient(135deg, rgba(236,72,153,0.25), rgba(59,130,246,0.25)); }
      .blob.blob-3 { top:50%; left:50%; transform: translate(-50%, -50%); width:80px; height:80px; background:linear-gradient(135deg, rgba(16,185,129,0.22), rgba(245,158,11,0.22)); }
      .badge { text-transform:uppercase; letter-spacing:.2em; font-weight:600; font-size:12px; color:#64748b; margin-bottom:10px; display:block; }
      h1 { margin:8px 0; font-size:40px; line-height:1.2; font-weight:800; }
      .gradient-text { background: linear-gradient(90deg, #1f2a44, #2f3a66, #c49a6c); -webkit-background-clip: text; background-clip: text; color: transparent; }
      .muted { color:#475569; margin:0 0 16px; font-size:16px; }
      .actions { display:flex; gap:12px; margin-top:24px; justify-content:center; align-items:center; }
      a.btn { text-decoration:none; padding:12px 18px; border-radius:12px; border:1px solid #e2e8f0; color:#0f172a; background:#fff; display:inline-flex; align-items:center; justify-content:center; gap:8px; font-weight:600; }
      a.btn.primary { background:#1e3a8a; color:#fff; border-color:#1e3a8a; box-shadow: 0 6px 18px rgba(30,58,138,.28); }
      a.btn:hover { opacity:.98; }
      .icon { width:80px; height:80px; border-radius:18px; background:linear-gradient(135deg,#8895b3,#e0c0a0); display:flex; align-items:center; justify-content:center; margin:0 auto 16px auto; box-shadow: 0 8px 24px rgba(0,0,0,.12); }
      .icon svg { width:40px; height:40px; color:#334155; }
      code { background:#f1f5f9; padding:2px 6px; border-radius:6px; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <section class="section">
        <div class="card">
          <div class="blob blob-1"></div>
          <div class="blob blob-2"></div>
          <div class="blob blob-3"></div>
          <div class="icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="8" x2="14" y2="14"/><line x1="14" y1="8" x2="8" y2="14"/></svg>
          </div>
          <p class="badge">ERROR 404</p>
          <h1 class="gradient-text">This page could not be found.</h1>
          <p class="muted">The link may be broken or the page may have been removed. Please check the URL or go back to the homepage.</p>
          <p class="muted">Path: <code>${pathname}</code></p>
          <div class="actions">
            <a class="btn primary" href="/">Go to Home</a>
            <a class="btn" href="#" onclick="history.back(); return false;">Go Back</a>
          </div>
        </div>
      </section>
    </div>
  </body>
  </html>`

  return new NextResponse(html, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export const config = {
  matcher: ['/dashboard/:path*'],
}

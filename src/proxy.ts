import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';

export default async function proxy(request: NextRequest) {
  const token = request.cookies.get('token')?.value;

  const url = request.nextUrl.clone();
  const isApi = url.pathname.startsWith('/api');
  const isLoginPage = url.pathname === '/login';

  let decoded = null;
  if (token) {
    decoded = await verifyToken(token);
  }

  // 1. Not Authenticated
  if (!decoded) {
    if (isApi) {
      return new NextResponse(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (!isLoginPage) {
      url.pathname = '/login';
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // 2. Authenticated
  if (isLoginPage || url.pathname === '/') {
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  const role = decoded.role;

  // Protect Admin API paths
  if (url.pathname.startsWith('/api/admin') && role !== 'admin') {
    return new NextResponse(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'content-type': 'application/json' },
    });
  }

  // Protect Cook API paths
  if (url.pathname.startsWith('/api/cook') && role !== 'cook' && role !== 'admin') {
    return new NextResponse(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'content-type': 'application/json' },
    });
  }

  // Inject headers for Route Handlers
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-user-id', decoded.userId);
  requestHeaders.set('x-user-email', decoded.email);
  requestHeaders.set('x-user-role', decoded.role);
  requestHeaders.set('x-user-name', decoded.name);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth/login
     * - api/auth/logout
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api/auth/login|api/auth/logout|_next/static|_next/image|favicon.ico).*)',
  ],
};

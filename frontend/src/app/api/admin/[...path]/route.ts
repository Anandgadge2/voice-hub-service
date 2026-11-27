import axios from 'axios';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function getBackendBaseUrl(): string {
  const raw =
    process.env.API_BASE_URL ||
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    'http://localhost:8080';
  return raw.replace(/\/+$/, '');
}

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const targetPath = path.join('/');
  const search = request.nextUrl.search;
  const targetUrl = `${getBackendBaseUrl()}/api/admin/${targetPath}${search}`;

  const adminApiKey = process.env.ADMIN_API_KEY;
  if (!adminApiKey) {
    return NextResponse.json(
      { error: 'CONFIG_ERROR', message: 'ADMIN_API_KEY is not configured on the Next.js server' },
      { status: 500 }
    );
  }

  let data: unknown = undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const rawBody = await request.text();
    if (rawBody) {
      try {
        data = JSON.parse(rawBody);
      } catch {
        data = rawBody;
      }
    }
  }

  try {
    const response = await axios.request({
      method: request.method,
      url: targetUrl,
      data,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
        'x-admin-key': adminApiKey,
      },
      validateStatus: () => true,
    });

    if (typeof response.data !== 'object' || response.data === null) {
      return NextResponse.json(
        {
          error: 'BAD_GATEWAY',
          message: `Backend returned non-JSON response (HTTP ${response.status})`,
        },
        { status: response.status >= 500 ? 502 : response.status }
      );
    }

    return NextResponse.json(response.data, { status: response.status });
  } catch (error: unknown) {
    const message = axios.isAxiosError(error)
      ? `Backend unreachable: ${error.message}`
      : 'Unexpected proxy error';
    return NextResponse.json({ error: 'BAD_GATEWAY', message }, { status: 502 });
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return proxyRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return proxyRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return proxyRequest(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return proxyRequest(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return proxyRequest(request, context);
}

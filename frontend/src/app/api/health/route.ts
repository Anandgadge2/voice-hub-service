import axios from 'axios';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function getBackendBaseUrl(): string {
  const raw =
    process.env.API_BASE_URL ||
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    'http://localhost:8080';
  return raw.replace(/\/+$/, '');
}

export async function GET(): Promise<NextResponse> {
  try {
    const response = await axios.get(`${getBackendBaseUrl()}/health`, {
      timeout: 5000,
      validateStatus: () => true,
    });
    if (
      response.status >= 500 ||
      typeof response.data !== 'object' ||
      response.data === null
    ) {
      return NextResponse.json(
        { status: 'offline', db: 'disconnected', upstreamStatus: response.status },
        { status: 503 }
      );
    }
    return NextResponse.json(response.data, { status: response.status });
  } catch {
    return NextResponse.json({ status: 'offline', db: 'disconnected' }, { status: 503 });
  }
}

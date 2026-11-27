import axios from 'axios';
import { NextResponse } from 'next/server';

const BACKEND_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080').replace(
  /\/+$/,
  ''
);

export async function GET(): Promise<NextResponse> {
  try {
    const response = await axios.get(`${BACKEND_BASE_URL}/health`, {
      timeout: 5000,
      validateStatus: () => true,
    });
    return NextResponse.json(response.data, { status: response.status });
  } catch {
    return NextResponse.json({ status: 'offline', db: 'disconnected' }, { status: 503 });
  }
}

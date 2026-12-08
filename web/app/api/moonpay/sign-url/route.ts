import { NextResponse } from 'next/server';
import { MoonPay } from '@moonpay/moonpay-node';
import { env } from '@/env';
import { withRateLimit } from "@/app/lib/server/rate-limit";

const MOONPAY_SECRET_KEY = env.MOONPAY_SECRET_KEY;

export const GET = withRateLimit(async function GET(request: Request) {
  try {

    // Extract the URL to sign from the query parameters
    const { searchParams } = new URL(request.url);
    const urlToSign = searchParams.get('url');

    if (!urlToSign) {
      return NextResponse.json(
        { error: 'URL parameter is required' },
        { status: 400 }
      );
    }

    if (!MOONPAY_SECRET_KEY) {
      return NextResponse.json(
        { error: 'MoonPay secret key is not configured' },
        { status: 500 }
      );
    }

    const moonPay = new MoonPay(
      MOONPAY_SECRET_KEY,
    );

    const signature = moonPay.url.generateSignature(
      urlToSign,
    );

    // Return the signature
    return NextResponse.json({ signature: signature });
  } catch (error) {
    console.error('Error signing MoonPay URL:', error);
    return NextResponse.json(
      { error: 'Failed to sign MoonPay URL' },
      { status: 500 }
    );
  }
});

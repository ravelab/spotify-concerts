import { NextRequest, NextResponse } from 'next/server';
import { exchangeCodeForToken } from '@/lib/spotify';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const clientId = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID;

  // Get stored values from cookies
  const storedState = request.cookies.get('spotify_auth_state')?.value;
  const codeVerifier = request.cookies.get('spotify_code_verifier')?.value;
  const returnUrl = request.cookies.get('spotify_return_url')?.value || '/';

  // Clean up cookies
  const cleanupResponse = (response: NextResponse) => {
    response.cookies.delete('spotify_code_verifier');
    response.cookies.delete('spotify_auth_state');
    response.cookies.delete('spotify_return_url');
    return response;
  };

  if (error) {
    const response = NextResponse.redirect(`${appUrl}/?error=${encodeURIComponent(error)}`);
    return cleanupResponse(response);
  }

  if (!code || !state) {
    const response = NextResponse.redirect(`${appUrl}/?error=missing_params`);
    return cleanupResponse(response);
  }

  if (state !== storedState) {
    const response = NextResponse.redirect(`${appUrl}/?error=state_mismatch`);
    return cleanupResponse(response);
  }

  if (!codeVerifier || !clientId) {
    const response = NextResponse.redirect(`${appUrl}/?error=missing_verifier`);
    return cleanupResponse(response);
  }

  try {
    const redirectUri = `${appUrl}/api/auth/callback`;
    const tokenData = await exchangeCodeForToken(code, clientId, redirectUri, codeVerifier);

    // Redirect back with token info in URL fragment (client-side only)
    // We use fragment so the token is never sent to the server in future requests
    const redirectUrl = new URL(returnUrl, appUrl);
    const fragment = new URLSearchParams({
      access_token: tokenData.access_token,
      expires_in: String(tokenData.expires_in),
    });

    const response = NextResponse.redirect(`${redirectUrl.toString()}#${fragment.toString()}`);
    return cleanupResponse(response);
  } catch (err) {
    console.error('Token exchange error:', err);
    const response = NextResponse.redirect(`${appUrl}/?error=token_exchange_failed`);
    return cleanupResponse(response);
  }
}

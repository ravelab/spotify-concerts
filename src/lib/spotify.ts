// Spotify API utilities with PKCE authentication

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_URL = 'https://api.spotify.com/v1';

export interface SpotifyTrack {
  id: string;
  name: string;
  artists: {
    id: string;
    name: string;
  }[];
}

export interface SpotifyPlaylist {
  id: string;
  name: string;
  tracks: {
    items: {
      track: SpotifyTrack | null;
    }[];
    total: number;
    next: string | null;
  };
}

export interface Artist {
  id: string;
  name: string;
}

// Generate a random string for PKCE code verifier
export function generateCodeVerifier(length: number = 128): string {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values)
    .map((x) => possible[x % possible.length])
    .join('');
}

// Generate SHA-256 hash and base64url encode for PKCE code challenge
export async function generateCodeChallenge(verifier: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);

  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

// Build Spotify authorization URL
export function buildAuthUrl(clientId: string, redirectUri: string, codeChallenge: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    state: state,
    scope: 'playlist-read-private playlist-read-collaborative',
  });

  return `${SPOTIFY_AUTH_URL}?${params.toString()}`;
}

// Exchange authorization code for access token
export async function exchangeCodeForToken(
  code: string,
  clientId: string,
  redirectUri: string,
  codeVerifier: string
): Promise<{ access_token: string; refresh_token: string; expires_in: number }> {
  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: codeVerifier,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to exchange code for token: ${error}`);
  }

  return response.json();
}

// Extract playlist ID from various Spotify URL formats
export function extractPlaylistId(input: string): string | null {
  // Handle direct ID input
  if (/^[a-zA-Z0-9]{22}$/.test(input)) {
    return input;
  }

  // Handle various URL formats
  const patterns = [
    /spotify\.com\/playlist\/([a-zA-Z0-9]{22})/,
    /spotify:playlist:([a-zA-Z0-9]{22})/,
    /open\.spotify\.com\/playlist\/([a-zA-Z0-9]{22})/,
  ];

  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match) {
      return match[1];
    }
  }

  return null;
}

// Fetch playlist details and all tracks
export async function fetchPlaylist(playlistId: string, accessToken: string): Promise<SpotifyPlaylist> {
  const response = await fetch(`${SPOTIFY_API_URL}/playlists/${playlistId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Spotify access token expired');
    }
    throw new Error(`Failed to fetch playlist: ${response.statusText}`);
  }

  return response.json();
}

// Fetch additional playlist tracks if there are more than 100
export async function fetchAllPlaylistTracks(
  playlistId: string,
  accessToken: string
): Promise<SpotifyTrack[]> {
  const tracks: SpotifyTrack[] = [];
  let nextUrl: string | null = `${SPOTIFY_API_URL}/playlists/${playlistId}/tracks?limit=100`;

  while (nextUrl) {
    const res: Response = await fetch(nextUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch playlist tracks: ${res.statusText}`);
    }

    const data = await res.json();

    for (const item of data.items) {
      if (item.track) {
        tracks.push(item.track);
      }
    }

    nextUrl = data.next;
  }

  return tracks;
}

// Extract unique artists from playlist tracks
export function extractUniqueArtists(tracks: SpotifyTrack[]): Artist[] {
  const artistMap = new Map<string, Artist>();

  for (const track of tracks) {
    for (const artist of track.artists) {
      if (!artistMap.has(artist.id)) {
        artistMap.set(artist.id, {
          id: artist.id,
          name: artist.name,
        });
      }
    }
  }

  return Array.from(artistMap.values());
}

'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import PlaylistInput from '@/components/PlaylistInput';
import PublicPlaylistInput from '@/components/PublicPlaylistInput';
import LocationPicker from '@/components/LocationPicker';
import { Location } from '@/lib/location';
import { Concert } from '@/lib/ticketmaster';
import ConcertList from '@/components/ConcertList';

interface Artist {
  id: string;
  name: string;
}

function HomeContent() {
  const searchParams = useSearchParams();

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [step, setStep] = useState<'input' | 'results'>('input');
  const [playlistName, setPlaylistName] = useState<string | null>(null);

  // Check for auth errors from callback
  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) {
      setError(getErrorMessage(errorParam));
    }
  }, [searchParams]);

  // Handle OAuth callback token from URL fragment
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash;
      if (hash) {
        const params = new URLSearchParams(hash.substring(1));
        const token = params.get('access_token');
        const expiresIn = params.get('expires_in');

        if (token) {
          setAccessToken(token);
          // Store in sessionStorage with expiry
          const expiry = Date.now() + (parseInt(expiresIn || '3600') * 1000);
          sessionStorage.setItem('spotify_token', JSON.stringify({ token, expiry }));
          // Clear the hash from URL
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      } else {
        // Check sessionStorage for existing token
        const stored = sessionStorage.getItem('spotify_token');
        if (stored) {
          const { token, expiry } = JSON.parse(stored);
          if (Date.now() < expiry) {
            setAccessToken(token);
          } else {
            sessionStorage.removeItem('spotify_token');
          }
        }
      }
    }
  }, []);

  const handleSpotifyAuth = useCallback(() => {
    const currentUrl = window.location.href.split('#')[0];
    window.location.href = `/api/auth/spotify?returnUrl=${encodeURIComponent(currentUrl)}`;
  }, []);

  const searchConcerts = useCallback(async (artistList: Artist[]) => {
    if (!location) {
      setError('Please select a location first');
      return;
    }

    const concertsResponse = await fetch('/api/concerts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        artists: artistList,
        latitude: location.latitude,
        longitude: location.longitude,
        radius: 100,
      }),
    });

    if (!concertsResponse.ok) {
      throw new Error('Failed to search for concerts');
    }

    const concertsData = await concertsResponse.json();
    setConcerts(concertsData.concerts);
  }, [location]);

  // Handle public playlist submission (no auth required)
  const handlePublicPlaylistSubmit = useCallback(async (playlistId: string) => {
    if (!location) {
      setError('Please select a location first');
      return;
    }

    setIsLoading(true);
    setError(null);
    setStep('results');
    setPlaylistName(null);

    try {
      // Fetch public playlist artists
      const playlistResponse = await fetch(`/api/playlist/public/${playlistId}`);

      if (!playlistResponse.ok) {
        const data = await playlistResponse.json();
        throw new Error(data.error || 'Failed to fetch playlist');
      }

      const playlistData = await playlistResponse.json();
      setArtists(playlistData.artists);
      setPlaylistName(playlistData.playlistName);

      // Search for concerts
      await searchConcerts(playlistData.artists);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setStep('input');
    } finally {
      setIsLoading(false);
    }
  }, [location, searchConcerts]);

  // Handle private playlist submission (requires auth)
  const handlePrivatePlaylistSubmit = useCallback(async (playlistId: string) => {
    if (!accessToken) {
      handleSpotifyAuth();
      return;
    }

    if (!location) {
      setError('Please select a location first');
      return;
    }

    setIsLoading(true);
    setError(null);
    setStep('results');
    setPlaylistName(null);

    try {
      // Fetch playlist artists
      const playlistResponse = await fetch(`/api/playlist/${playlistId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!playlistResponse.ok) {
        if (playlistResponse.status === 401) {
          sessionStorage.removeItem('spotify_token');
          setAccessToken(null);
          handleSpotifyAuth();
          return;
        }
        throw new Error('Failed to fetch playlist');
      }

      const playlistData = await playlistResponse.json();
      setArtists(playlistData.artists);

      // Search for concerts
      await searchConcerts(playlistData.artists);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setStep('input');
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, location, handleSpotifyAuth, searchConcerts]);

  const handleReset = () => {
    setStep('input');
    setConcerts([]);
    setArtists([]);
    setError(null);
    setPlaylistName(null);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {step === 'input' ? (
        <div className="space-y-8">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-white mb-3">
              Find Concerts from Your Playlists
            </h2>
            <p className="text-gray-400 max-w-md mx-auto">
              Enter a Spotify playlist URL and your location to discover upcoming concerts by your favorite artists.
            </p>
          </div>

          {error && (
            <div className="max-w-xl mx-auto p-4 bg-red-900/20 border border-red-800 rounded-lg">
              <p className="text-red-400">{error}</p>
            </div>
          )}

          <div className="flex flex-col items-center gap-6">
            <LocationPicker
              onLocationSelect={setLocation}
              selectedLocation={location}
              disabled={isLoading}
            />

            {/* Public Playlist Input - No auth required */}
            <PublicPlaylistInput
              onSubmit={handlePublicPlaylistSubmit}
              disabled={isLoading}
            />

            <div className="w-full max-w-xl flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-700" />
              <span className="text-sm text-gray-500">or use a private playlist</span>
              <div className="flex-1 h-px bg-gray-700" />
            </div>

            {/* Private Playlist Input - Requires auth */}
            <div className="w-full max-w-xl">
              <PlaylistInput
                onSubmit={handlePrivatePlaylistSubmit}
                disabled={isLoading}
              />

              <div className="mt-3 text-center">
                {!accessToken && (
                  <p className="text-sm text-gray-500">
                    You&apos;ll be asked to connect your Spotify account when you search private playlists.
                  </p>
                )}

                {accessToken && (
                  <p className="text-sm text-spotify-green flex items-center justify-center gap-1">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Connected to Spotify
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <button
            onClick={handleReset}
            className="mb-6 flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Search another playlist
          </button>

          {location && (
            <p className="text-sm text-gray-400 mb-4">
              {playlistName && <span className="text-white font-medium">{playlistName}</span>}
              {playlistName && ' - '}
              Showing concerts near {location.city || 'your location'}
              {artists.length > 0 && ` for ${artists.length} artists`}
            </p>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-900/20 border border-red-800 rounded-lg">
              <p className="text-red-400">{error}</p>
            </div>
          )}

          <ConcertList
            concerts={concerts}
            isLoading={isLoading}
            searchedArtists={artists.length}
          />
        </div>
      )}
    </div>
  );
}

function getErrorMessage(code: string): string {
  switch (code) {
    case 'access_denied':
      return 'Spotify access was denied. Please try again.';
    case 'state_mismatch':
      return 'Authentication error. Please try again.';
    case 'token_exchange_failed':
      return 'Failed to complete authentication. Please try again.';
    default:
      return 'An authentication error occurred.';
  }
}

function LoadingFallback() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-center h-64">
        <svg className="animate-spin h-8 w-8 text-spotify-green" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <HomeContent />
    </Suspense>
  );
}

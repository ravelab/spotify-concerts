'use client';

import { useState } from 'react';
import { extractPlaylistId } from '@/lib/spotify';

interface PublicPlaylistInputProps {
  onSubmit: (playlistId: string) => void;
  disabled?: boolean;
}

export default function PublicPlaylistInput({ onSubmit, disabled }: PublicPlaylistInputProps) {
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const playlistId = extractPlaylistId(input.trim());
    if (!playlistId) {
      setError('Please enter a valid Spotify playlist URL or ID');
      return;
    }

    onSubmit(playlistId);
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-xl">
      <div className="flex items-center gap-2 mb-2">
        <label htmlFor="public-playlist-url" className="block text-sm font-medium text-gray-300">
          Public Playlist URL
        </label>
        <span className="px-2 py-0.5 text-xs bg-green-900/50 text-green-400 rounded-full">
          No login required
        </span>
      </div>
      <div className="flex gap-2">
        <input
          id="public-playlist-url"
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError(null);
          }}
          placeholder="https://open.spotify.com/playlist/..."
          className="flex-1 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-spotify-green focus:border-transparent"
          disabled={disabled}
        />
        <button
          type="submit"
          disabled={disabled || !input.trim()}
          className="px-6 py-3 bg-spotify-green text-black font-semibold rounded-lg hover:bg-green-400 focus:outline-none focus:ring-2 focus:ring-spotify-green focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Search
        </button>
      </div>
      {error && (
        <p className="mt-2 text-sm text-red-400">{error}</p>
      )}
      <p className="mt-2 text-xs text-gray-500">
        Works with any public playlist - no Spotify account needed
      </p>
    </form>
  );
}

'use client';

import { Concert } from '@/lib/ticketmaster';
import ConcertCard from './ConcertCard';

interface ConcertListProps {
  concerts: Concert[];
  isLoading: boolean;
  searchedArtists?: number;
}

export default function ConcertList({ concerts, isLoading, searchedArtists }: ConcertListProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <svg className="animate-spin h-8 w-8 text-spotify-green mb-4" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
        <p className="text-gray-400">Searching for concerts...</p>
        {searchedArtists && searchedArtists > 0 && (
          <p className="text-sm text-gray-500 mt-1">Checking {searchedArtists} artists</p>
        )}
      </div>
    );
  }

  if (concerts.length === 0) {
    return (
      <div className="text-center py-12">
        <svg className="mx-auto h-12 w-12 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h3 className="mt-4 text-lg font-medium text-white">No concerts found</h3>
        <p className="mt-2 text-gray-400">
          No upcoming concerts were found for artists in your playlist near your location.
        </p>
        <p className="text-sm text-gray-500 mt-1">
          Try a different playlist or expand your search radius.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">
          {concerts.length} Concert{concerts.length !== 1 ? 's' : ''} Found
        </h2>
        <p className="text-sm text-gray-400">Sorted by date</p>
      </div>
      <div className="space-y-4">
        {concerts.map((concert) => (
          <ConcertCard key={concert.id} concert={concert} />
        ))}
      </div>
    </div>
  );
}

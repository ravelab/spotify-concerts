import Image from 'next/image';
import { Concert } from '@/lib/ticketmaster';

interface ConcertCardProps {
  concert: Concert;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTime(timeStr?: string): string {
  if (!timeStr) return '';
  const [hours, minutes] = timeStr.split(':');
  const date = new Date();
  date.setHours(parseInt(hours), parseInt(minutes));
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatPrice(priceRange?: Concert['priceRange']): string {
  if (!priceRange) return 'Price TBA';
  const { min, max, currency } = priceRange;
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  if (min === max) return formatter.format(min);
  return `${formatter.format(min)} - ${formatter.format(max)}`;
}

export default function ConcertCard({ concert }: ConcertCardProps) {
  const venueLocation = [concert.venue.city, concert.venue.state, concert.venue.country]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg overflow-hidden hover:border-gray-600 transition-colors">
      <div className="flex">
        {concert.image && (
          <div className="w-32 h-32 flex-shrink-0 relative">
            <Image
              src={concert.image}
              alt={concert.name}
              fill
              className="object-cover"
              unoptimized
            />
          </div>
        )}
        <div className="flex-1 p-4 min-w-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-white truncate">{concert.name}</h3>
              <p className="text-sm text-spotify-green mt-0.5">{concert.artistName}</p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-sm font-medium text-white">{formatDate(concert.date)}</p>
              {concert.time && (
                <p className="text-xs text-gray-400">{formatTime(concert.time)}</p>
              )}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2 text-sm text-gray-400">
            <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
            </svg>
            <span className="truncate">{concert.venue.name}</span>
          </div>
          <p className="text-xs text-gray-500 ml-6 truncate">{venueLocation}</p>

          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm text-gray-300">{formatPrice(concert.priceRange)}</span>
            <a
              href={concert.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-spotify-green text-black text-sm font-medium rounded hover:bg-green-400 transition-colors"
            >
              Get Tickets
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

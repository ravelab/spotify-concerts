// Ticketmaster Discovery API utilities

const TICKETMASTER_API_URL = 'https://app.ticketmaster.com/discovery/v2';

// Words that indicate a tribute/cover band (case-insensitive)
const TRIBUTE_KEYWORDS = [
  'tribute',
  'tribute to',
  'tributo',
  'cover band',
  'covers',
  'experience',
  'the experience',
  'celebration of',
  'celebrating',
  'music of',
  'songs of',
  'legacy of',
  'remembering',
  'salute to',
  'homage',
  're-creation',
  'recreation',
  'mania',
  'forever',
  'almost',
  'nearly',
  'uk',
  'australian',
  'american',
  'ultimate',
  'complete',
  'definitive',
  'authorized',
  'official tribute',
  'starring',
  'formerly of',
  'ex-',
];

// Common city names and abbreviations that could cause false matches
const CITY_KEYWORDS = [
  'la', 'l.a.', 'los angeles',
  'ny', 'n.y.', 'new york', 'nyc',
  'sf', 's.f.', 'san francisco',
  'dc', 'd.c.', 'washington',
  'chi', 'chicago',
  'atl', 'atlanta',
  'phx', 'phoenix',
  'dal', 'dallas',
  'hou', 'houston',
  'den', 'denver',
  'sea', 'seattle',
  'mia', 'miami',
  'bos', 'boston',
  'philly', 'philadelphia',
  'vegas', 'las vegas',
  'austin',
  'nashville',
  'portland',
  'detroit',
  'minneapolis',
  'san diego',
  'tampa',
  'orlando',
  'charlotte',
  'pittsburgh',
  'cleveland',
  'cincinnati',
  'st. louis', 'st louis',
  'kansas city',
  'salt lake',
  'new orleans',
  'london',
  'paris',
  'berlin',
  'tokyo',
  'sydney',
  'melbourne',
  'toronto',
  'vancouver',
  'montreal',
];

export interface Concert {
  id: string;
  name: string;
  url: string;
  date: string;
  time?: string;
  venue: {
    name: string;
    city: string;
    state?: string;
    country: string;
  };
  priceRange?: {
    min: number;
    max: number;
    currency: string;
  };
  image?: string;
  artistName: string;
}

export interface TicketmasterEvent {
  id: string;
  name: string;
  url: string;
  dates: {
    start: {
      localDate: string;
      localTime?: string;
    };
  };
  _embedded?: {
    venues?: {
      name: string;
      city: { name: string };
      state?: { stateCode: string };
      country: { countryCode: string };
    }[];
  };
  priceRanges?: {
    min: number;
    max: number;
    currency: string;
  }[];
  images?: {
    url: string;
    width: number;
    height: number;
  }[];
}

export interface SearchParams {
  artistName: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  startDate?: string;
  endDate?: string;
}

// Search for events by artist near a location
export async function searchConcerts(
  apiKey: string,
  params: SearchParams
): Promise<Concert[]> {
  const queryParams = new URLSearchParams({
    apikey: apiKey,
    keyword: params.artistName,
    classificationName: 'music',
    size: '20',
    sort: 'date,asc',
  });

  if (params.latitude && params.longitude) {
    queryParams.set('latlong', `${params.latitude},${params.longitude}`);
    queryParams.set('radius', String(params.radius || 100));
    queryParams.set('unit', 'miles');
  }

  if (params.startDate) {
    queryParams.set('startDateTime', `${params.startDate}T00:00:00Z`);
  }

  if (params.endDate) {
    queryParams.set('endDateTime', `${params.endDate}T23:59:59Z`);
  }

  const response = await fetch(`${TICKETMASTER_API_URL}/events.json?${queryParams.toString()}`);

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('Rate limit exceeded. Please try again later.');
    }
    throw new Error(`Ticketmaster API error: ${response.statusText}`);
  }

  const data = await response.json();

  if (!data._embedded?.events) {
    return [];
  }

  return data._embedded.events.map((event: TicketmasterEvent) => ({
    id: event.id,
    name: event.name,
    url: event.url,
    date: event.dates.start.localDate,
    time: event.dates.start.localTime,
    venue: {
      name: event._embedded?.venues?.[0]?.name || 'TBA',
      city: event._embedded?.venues?.[0]?.city?.name || 'TBA',
      state: event._embedded?.venues?.[0]?.state?.stateCode,
      country: event._embedded?.venues?.[0]?.country?.countryCode || '',
    },
    priceRange: event.priceRanges?.[0]
      ? {
          min: event.priceRanges[0].min,
          max: event.priceRanges[0].max,
          currency: event.priceRanges[0].currency,
        }
      : undefined,
    image: getBestImage(event.images),
    artistName: params.artistName,
  }));
}

// Get the best quality image from available images
function getBestImage(images?: { url: string; width: number; height: number }[]): string | undefined {
  if (!images || images.length === 0) return undefined;

  // Sort by width descending and get the largest that's not too big
  const sorted = [...images].sort((a, b) => b.width - a.width);
  const suitable = sorted.find((img) => img.width <= 640) || sorted[sorted.length - 1];

  return suitable?.url;
}

// Check if the event name indicates it's a tribute or cover band
function isTributeOrCover(eventName: string, artistName: string): boolean {
  const lowerEventName = eventName.toLowerCase();
  const lowerArtistName = artistName.toLowerCase();

  // Check for tribute keywords in the event name
  for (const keyword of TRIBUTE_KEYWORDS) {
    if (lowerEventName.includes(keyword)) {
      // Make sure the keyword isn't part of the actual artist name
      if (!lowerArtistName.includes(keyword)) {
        return true;
      }
    }
  }

  // Check for patterns like "A Tribute to [Artist]" or "[Artist] Tribute"
  if (lowerEventName.includes(`tribute to ${lowerArtistName}`)) return true;
  if (lowerEventName.includes(`${lowerArtistName} tribute`)) return true;
  if (lowerEventName.includes(`tribute: ${lowerArtistName}`)) return true;

  // Check for "The [Something] Experience" pattern (unless artist name contains "experience")
  if (!lowerArtistName.includes('experience') && /the .+ experience/i.test(eventName)) {
    return true;
  }

  // Check for cover band patterns
  if (/covers?\s+(of\s+)?/i.test(lowerEventName) && !lowerArtistName.includes('cover')) {
    return true;
  }

  return false;
}

// Check if the artist name might cause city-based false matches
function mightMatchCity(artistName: string): boolean {
  const lowerName = artistName.toLowerCase().trim();

  // Very short names (1-2 chars) are risky
  if (lowerName.length <= 2) return true;

  // Check against city keywords
  for (const city of CITY_KEYWORDS) {
    // Exact match or the artist name is just "The [City]"
    if (lowerName === city || lowerName === `the ${city}` || lowerName === `the ${city}'s`) {
      return true;
    }
  }

  return false;
}

// Validate that the event is actually for the searched artist
function isValidMatch(eventName: string, artistName: string, venue: { city: string; state?: string }): boolean {
  const lowerEventName = eventName.toLowerCase();
  const lowerArtistName = artistName.toLowerCase();

  // If artist name might match a city, be extra strict
  if (mightMatchCity(artistName)) {
    // Require the full artist name to appear in the event name
    // AND the event shouldn't just be the city name appearing in a generic way
    const venueCity = venue.city.toLowerCase();
    const venueState = venue.state?.toLowerCase() || '';

    // If the event name contains the city/state but not clearly the artist, reject
    if (
      (lowerEventName.includes(venueCity) || lowerEventName.includes(venueState)) &&
      !lowerEventName.includes(lowerArtistName)
    ) {
      return false;
    }

    // For short artist names, require exact word boundary match
    const artistWords = lowerArtistName.split(/\s+/);
    const eventWords = lowerEventName.split(/\s+/);

    // Check if all artist words appear as complete words in the event name
    const allWordsMatch = artistWords.every((word) =>
      eventWords.some((eventWord) => eventWord === word || eventWord.startsWith(word + "'"))
    );

    if (!allWordsMatch) {
      return false;
    }
  }

  return true;
}

// Filter concerts to remove tributes, covers, and false city matches
function filterConcerts(concerts: Concert[]): Concert[] {
  return concerts.filter((concert) => {
    // Skip tribute/cover bands
    if (isTributeOrCover(concert.name, concert.artistName)) {
      return false;
    }

    // Skip potential city name false matches
    if (!isValidMatch(concert.name, concert.artistName, concert.venue)) {
      return false;
    }

    return true;
  });
}

// Search for concerts for multiple artists
export async function searchConcertsForArtists(
  apiKey: string,
  artists: { id: string; name: string }[],
  location: { latitude: number; longitude: number },
  radius: number = 100
): Promise<Concert[]> {
  const allConcerts: Concert[] = [];
  const seenIds = new Set<string>();

  // Get dates for next 6 months
  const startDate = new Date().toISOString().split('T')[0];
  const endDate = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  // Process artists in batches to avoid rate limiting
  const batchSize = 5;
  for (let i = 0; i < artists.length; i += batchSize) {
    const batch = artists.slice(i, i + batchSize);

    const results = await Promise.all(
      batch.map(async (artist) => {
        try {
          return await searchConcerts(apiKey, {
            artistName: artist.name,
            latitude: location.latitude,
            longitude: location.longitude,
            radius,
            startDate,
            endDate,
          });
        } catch (error) {
          console.error(`Error searching concerts for ${artist.name}:`, error);
          return [];
        }
      })
    );

    for (const concerts of results) {
      for (const concert of concerts) {
        if (!seenIds.has(concert.id)) {
          seenIds.add(concert.id);
          allConcerts.push(concert);
        }
      }
    }

    // Add a small delay between batches to avoid rate limiting
    if (i + batchSize < artists.length) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  // Filter out tributes, covers, and false city matches
  const filteredConcerts = filterConcerts(allConcerts);

  // Sort by date
  return filteredConcerts.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

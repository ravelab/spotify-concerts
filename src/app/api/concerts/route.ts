import { NextRequest, NextResponse } from 'next/server';
import { searchConcertsForArtists } from '@/lib/ticketmaster';

export async function POST(request: NextRequest) {
  const apiKey = process.env.TICKETMASTER_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ error: 'Ticketmaster API key not configured' }, { status: 500 });
  }

  try {
    const body = await request.json();
    const { artists, latitude, longitude, radius = 100 } = body;

    if (!artists || !Array.isArray(artists) || artists.length === 0) {
      return NextResponse.json({ error: 'Artists array is required' }, { status: 400 });
    }

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return NextResponse.json({ error: 'Valid latitude and longitude are required' }, { status: 400 });
    }

    const concerts = await searchConcertsForArtists(
      apiKey,
      artists,
      { latitude, longitude },
      radius
    );

    return NextResponse.json({
      concerts,
      total: concerts.length,
      searchedArtists: artists.length,
    });
  } catch (error) {
    console.error('Concert search error:', error);

    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ error: 'Failed to search for concerts' }, { status: 500 });
  }
}

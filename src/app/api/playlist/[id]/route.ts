import { NextRequest, NextResponse } from 'next/server';
import { fetchAllPlaylistTracks, extractUniqueArtists } from '@/lib/spotify';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: playlistId } = await params;
  const authHeader = request.headers.get('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Missing or invalid authorization header' }, { status: 401 });
  }

  const accessToken = authHeader.substring(7);

  try {
    const tracks = await fetchAllPlaylistTracks(playlistId, accessToken);
    const artists = extractUniqueArtists(tracks);

    return NextResponse.json({
      playlistId,
      trackCount: tracks.length,
      artists,
    });
  } catch (error) {
    console.error('Playlist fetch error:', error);

    if (error instanceof Error) {
      if (error.message.includes('expired')) {
        return NextResponse.json({ error: 'Access token expired' }, { status: 401 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ error: 'Failed to fetch playlist' }, { status: 500 });
  }
}

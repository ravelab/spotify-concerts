import { NextRequest, NextResponse } from 'next/server';

interface EmbedTrack {
  title: string;
  subtitle: string; // Artist name(s)
}

interface EmbedData {
  title: string;
  trackList: EmbedTrack[];
}

// Fetch public playlist data from Spotify's embed endpoint (no auth required)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: playlistId } = await params;

  try {
    // Fetch the embed page HTML
    const embedUrl = `https://open.spotify.com/embed/playlist/${playlistId}`;
    const response = await fetch(embedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });
      }
      throw new Error(`Failed to fetch playlist: ${response.statusText}`);
    }

    const html = await response.text();

    // Extract the __NEXT_DATA__ JSON from the embed page
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.+?)<\/script>/);

    if (!nextDataMatch) {
      // Try alternative: extract from resource script
      const resourceMatch = html.match(/Spotify\.Entity\s*=\s*({.+?});/s);
      if (resourceMatch) {
        try {
          const entityData = JSON.parse(resourceMatch[1]);
          return extractArtistsFromEntity(entityData, playlistId);
        } catch {
          // Continue to fallback
        }
      }

      // Fallback: try to extract from meta tags and visible content
      return extractArtistsFromHtml(html, playlistId);
    }

    try {
      const nextData = JSON.parse(nextDataMatch[1]);
      const entity = nextData?.props?.pageProps?.state?.data?.entity;

      if (entity && entity.trackList) {
        const artists = extractUniqueArtists(entity.trackList);
        return NextResponse.json({
          playlistId,
          playlistName: entity.title || 'Public Playlist',
          trackCount: entity.trackList.length,
          artists,
          source: 'public',
        });
      }
    } catch (parseError) {
      console.error('Failed to parse __NEXT_DATA__:', parseError);
    }

    // Fallback to HTML extraction
    return extractArtistsFromHtml(html, playlistId);

  } catch (error) {
    console.error('Public playlist fetch error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch public playlist' },
      { status: 500 }
    );
  }
}

function extractUniqueArtists(trackList: EmbedTrack[]): { id: string; name: string }[] {
  const artistMap = new Map<string, { id: string; name: string }>();

  for (const track of trackList) {
    if (track.subtitle) {
      // Subtitle often contains comma-separated artists
      const artistNames = track.subtitle.split(/,\s*|&\s*|\s+feat\.\s+|\s+ft\.\s+/i);
      for (const name of artistNames) {
        const cleanName = name.trim();
        if (cleanName && !artistMap.has(cleanName.toLowerCase())) {
          artistMap.set(cleanName.toLowerCase(), {
            id: `public-${Buffer.from(cleanName.toLowerCase()).toString('base64').slice(0, 22)}`,
            name: cleanName,
          });
        }
      }
    }
  }

  return Array.from(artistMap.values());
}

function extractArtistsFromEntity(entity: Record<string, unknown>, playlistId: string): NextResponse {
  const trackList = entity.trackList as EmbedTrack[] | undefined;
  if (trackList && Array.isArray(trackList)) {
    const artists = extractUniqueArtists(trackList);
    return NextResponse.json({
      playlistId,
      playlistName: (entity.title as string) || 'Public Playlist',
      trackCount: trackList.length,
      artists,
      source: 'public',
    });
  }

  return NextResponse.json({ error: 'Could not extract tracks from playlist' }, { status: 500 });
}

function extractArtistsFromHtml(html: string, playlistId: string): NextResponse {
  // Try to extract artist names from meta tags and structured data
  const artists: { id: string; name: string }[] = [];
  const seenNames = new Set<string>();

  // Look for music:musician meta tags
  const musicianMatches = html.matchAll(/property="music:musician"[^>]*content="([^"]+)"/g);
  for (const match of musicianMatches) {
    const name = match[1];
    if (name && !seenNames.has(name.toLowerCase())) {
      seenNames.add(name.toLowerCase());
      artists.push({
        id: `public-${Buffer.from(name.toLowerCase()).toString('base64').slice(0, 22)}`,
        name,
      });
    }
  }

  // Look for JSON-LD structured data
  const jsonLdMatch = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s);
  if (jsonLdMatch) {
    try {
      const ldData = JSON.parse(jsonLdMatch[1]);
      if (ldData.track && Array.isArray(ldData.track)) {
        for (const track of ldData.track) {
          if (track.byArtist) {
            const artistList = Array.isArray(track.byArtist) ? track.byArtist : [track.byArtist];
            for (const artist of artistList) {
              const name = artist.name || artist;
              if (name && typeof name === 'string' && !seenNames.has(name.toLowerCase())) {
                seenNames.add(name.toLowerCase());
                artists.push({
                  id: `public-${Buffer.from(name.toLowerCase()).toString('base64').slice(0, 22)}`,
                  name,
                });
              }
            }
          }
        }
      }
    } catch {
      // JSON-LD parse failed, continue
    }
  }

  // Extract from og:description which often lists artists
  const descMatch = html.match(/property="og:description"[^>]*content="([^"]+)"/);
  if (descMatch && artists.length === 0) {
    // Description often has format: "Playlist · Artist1 · Artist2 · ..."
    const parts = descMatch[1].split(/\s*[·•]\s*/);
    for (const part of parts.slice(1)) { // Skip first part which is usually "Playlist"
      const name = part.trim();
      if (name && name.length < 50 && !seenNames.has(name.toLowerCase())) {
        seenNames.add(name.toLowerCase());
        artists.push({
          id: `public-${Buffer.from(name.toLowerCase()).toString('base64').slice(0, 22)}`,
          name,
        });
      }
    }
  }

  if (artists.length === 0) {
    return NextResponse.json(
      { error: 'Could not extract artists from this playlist. It may be private or empty.' },
      { status: 400 }
    );
  }

  return NextResponse.json({
    playlistId,
    playlistName: 'Public Playlist',
    trackCount: artists.length, // Approximation
    artists,
    source: 'public',
  });
}

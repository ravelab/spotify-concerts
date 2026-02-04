// Geolocation utilities

export interface Location {
  latitude: number;
  longitude: number;
  city?: string;
}

export interface GeolocationError {
  code: 'PERMISSION_DENIED' | 'POSITION_UNAVAILABLE' | 'TIMEOUT' | 'NOT_SUPPORTED';
  message: string;
}

// Get user's current position using browser geolocation
export function getCurrentPosition(): Promise<Location> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject({
        code: 'NOT_SUPPORTED',
        message: 'Geolocation is not supported by your browser',
      } as GeolocationError);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        let code: GeolocationError['code'];
        switch (error.code) {
          case error.PERMISSION_DENIED:
            code = 'PERMISSION_DENIED';
            break;
          case error.POSITION_UNAVAILABLE:
            code = 'POSITION_UNAVAILABLE';
            break;
          case error.TIMEOUT:
            code = 'TIMEOUT';
            break;
          default:
            code = 'NOT_SUPPORTED';
        }
        reject({
          code,
          message: error.message || 'Failed to get location',
        } as GeolocationError);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000, // 5 minutes cache
      }
    );
  });
}

// Common cities with their coordinates for fallback/selection
export const popularCities: { name: string; latitude: number; longitude: number }[] = [
  { name: 'New York, NY', latitude: 40.7128, longitude: -74.006 },
  { name: 'Los Angeles, CA', latitude: 34.0522, longitude: -118.2437 },
  { name: 'Chicago, IL', latitude: 41.8781, longitude: -87.6298 },
  { name: 'Houston, TX', latitude: 29.7604, longitude: -95.3698 },
  { name: 'Phoenix, AZ', latitude: 33.4484, longitude: -112.074 },
  { name: 'Philadelphia, PA', latitude: 39.9526, longitude: -75.1652 },
  { name: 'San Antonio, TX', latitude: 29.4241, longitude: -98.4936 },
  { name: 'San Diego, CA', latitude: 32.7157, longitude: -117.1611 },
  { name: 'Dallas, TX', latitude: 32.7767, longitude: -96.797 },
  { name: 'San Francisco, CA', latitude: 37.7749, longitude: -122.4194 },
  { name: 'Austin, TX', latitude: 30.2672, longitude: -97.7431 },
  { name: 'Seattle, WA', latitude: 47.6062, longitude: -122.3321 },
  { name: 'Denver, CO', latitude: 39.7392, longitude: -104.9903 },
  { name: 'Boston, MA', latitude: 42.3601, longitude: -71.0589 },
  { name: 'Nashville, TN', latitude: 36.1627, longitude: -86.7816 },
  { name: 'Atlanta, GA', latitude: 33.749, longitude: -84.388 },
  { name: 'Miami, FL', latitude: 25.7617, longitude: -80.1918 },
  { name: 'Portland, OR', latitude: 45.5152, longitude: -122.6784 },
  { name: 'Las Vegas, NV', latitude: 36.1699, longitude: -115.1398 },
  { name: 'Detroit, MI', latitude: 42.3314, longitude: -83.0458 },
];

// Find a city by partial name match
export function findCity(query: string): typeof popularCities[0] | undefined {
  const lowerQuery = query.toLowerCase();
  return popularCities.find(
    (city) =>
      city.name.toLowerCase().includes(lowerQuery) ||
      lowerQuery.includes(city.name.toLowerCase().split(',')[0])
  );
}

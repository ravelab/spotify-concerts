'use client';

import { useState } from 'react';
import { getCurrentPosition, popularCities, Location } from '@/lib/location';

interface LocationPickerProps {
  onLocationSelect: (location: Location) => void;
  selectedLocation: Location | null;
  disabled?: boolean;
}

export default function LocationPicker({ onLocationSelect, selectedLocation, disabled }: LocationPickerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCityList, setShowCityList] = useState(false);

  const handleUseMyLocation = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const location = await getCurrentPosition();
      onLocationSelect({ ...location, city: 'Current Location' });
      setShowCityList(false);
    } catch (err) {
      const error = err as { code: string; message: string };
      if (error.code === 'PERMISSION_DENIED') {
        setError('Location permission denied. Please select a city instead.');
        setShowCityList(true);
      } else {
        setError(error.message || 'Failed to get location');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCitySelect = (city: typeof popularCities[0]) => {
    onLocationSelect({
      latitude: city.latitude,
      longitude: city.longitude,
      city: city.name,
    });
    setShowCityList(false);
    setError(null);
  };

  return (
    <div className="w-full max-w-xl">
      <label className="block text-sm font-medium text-gray-300 mb-2">
        Your Location
      </label>

      {selectedLocation ? (
        <div className="flex items-center gap-3 p-3 bg-gray-800 border border-gray-700 rounded-lg">
          <svg className="w-5 h-5 text-spotify-green" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
          </svg>
          <span className="flex-1 text-white">{selectedLocation.city || 'Location set'}</span>
          <button
            onClick={() => {
              onLocationSelect(null as unknown as Location);
              setShowCityList(false);
            }}
            className="text-gray-400 hover:text-white"
            disabled={disabled}
          >
            Change
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <button
            onClick={handleUseMyLocation}
            disabled={isLoading || disabled}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-spotify-green disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Getting location...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
                <span>Use my location</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-700" />
            <span className="text-sm text-gray-500">or</span>
            <div className="flex-1 h-px bg-gray-700" />
          </div>

          <button
            onClick={() => setShowCityList(!showCityList)}
            disabled={disabled}
            className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-spotify-green disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Select a city
          </button>

          {showCityList && (
            <div className="max-h-60 overflow-y-auto bg-gray-800 border border-gray-700 rounded-lg">
              {popularCities.map((city) => (
                <button
                  key={city.name}
                  onClick={() => handleCitySelect(city)}
                  className="w-full px-4 py-2 text-left text-white hover:bg-gray-700 focus:outline-none focus:bg-gray-700 transition-colors"
                >
                  {city.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="mt-2 text-sm text-red-400">{error}</p>
      )}
    </div>
  );
}

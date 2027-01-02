import { useState, useCallback } from 'react';
import { fetchPropertyDetailsByParcelId } from './firebaseConfig';
import type { PropertyDetailsData } from '../types';

interface UsePropertyDetailsReturn {
  propertyDetails: PropertyDetailsData | null;
  isLoading: boolean;
  error: Error | null;
  fetchPropertyDetails: (parcelId: string, date?: string) => Promise<void>;
}

export const usePropertyDetails = (): UsePropertyDetailsReturn => {
  const [propertyDetails, setPropertyDetails] = useState<PropertyDetailsData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchPropertyDetails = useCallback(async (parcelId: string, date?: string) => {
    if (!parcelId.trim()) {
      setError(new Error('Parcel ID is required'));
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      
      
      const details = await fetchPropertyDetailsByParcelId(parcelId, date);

      // A successful callable with no Layer 13 address is a failed load, not a
      // real $0 parcel. Optional fields may still be missing on a good payload.
      if (!details?.overview?.fullAddress || details.overview.fullAddress === "Address not available") {
        throw new Error("Unable to load property details");
      }

      setPropertyDetails(details);
    } catch (err) {
      console.error('[usePropertyDetails] Error fetching property details:', err);
      setError(err instanceof Error ? err : new Error('Failed to fetch property details'));
      setPropertyDetails(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    propertyDetails,
    isLoading,
    error,
    fetchPropertyDetails,
  };
}; 
/**
 * HTTP cloud function that generates and stores parcel ID address pairings
 * by fetching from EGIS Layer 13 (current fiscal year/quarter) and uploading to Firebase storage.
 *
 * The January 1 scheduler calls the same helper in-process. Manual CLI / HTTPS
 * callers still go through createHttp("internal") and must send EXTERNAL_API_TOKEN.
 */

import {createHttp, sendSuccessResponse, sendErrorResponse} from "../lib/FunctionsClient";
import {fetchAllParcelIdAddressPairingsHelper} from "../lib/EGISClient";
import {storeParcelIdAddressPairings} from "../lib/StorageClient";

export type ParcelIdAddressPairingsWriteResult = {
  recordCount: number;
  timestamp: string;
};

/**
 * Rebuild the citywide search index from EGIS Layer 13 for the current FY/quarter
 * and write a new gzip object to the pairings bucket.
 *
 * Shared by the internal HTTPS endpoint and the yearly scheduler so the cron job
 * does not have to fake an HTTP request or present EXTERNAL_API_TOKEN.
 *
 * @return Record count and ISO timestamp of the completed write.
 */
export async function generateAndStoreParcelIdAddressPairingsHelper():
  Promise<ParcelIdAddressPairingsWriteResult> {
  console.log("[GenerateAndStoreParcelIdAddressPairings] Starting generation and storage process");

  // Fetch all parcel ID address pairings from EGIS API
  console.log("[GenerateAndStoreParcelIdAddressPairings] Fetching parcel ID address pairings from EGIS API");
  const parcelIdAddressPairings = await fetchAllParcelIdAddressPairingsHelper();

  console.log(`[GenerateAndStoreParcelIdAddressPairings] Fetched ${parcelIdAddressPairings.length} parcel ID address pairings`);

  // Upload to Firebase storage
  console.log("[GenerateAndStoreParcelIdAddressPairings] Uploading to Firebase storage");
  await storeParcelIdAddressPairings(parcelIdAddressPairings);

  console.log("[GenerateAndStoreParcelIdAddressPairings] Successfully completed generation and storage");

  return {
    recordCount: parcelIdAddressPairings.length,
    timestamp: new Date().toISOString(),
  };
}

export const generateAndStoreParcelIdAddressPairings = createHttp("internal", async (req, res) => {
  // Only allow POST requests
  if (req.method !== "POST") {
    console.error(`[GenerateAndStoreParcelIdAddressPairings] Invalid method: ${req.method}`);
    sendErrorResponse(res, "Method not allowed. Only POST requests are supported.", 405);
    return;
  }

  const result = await generateAndStoreParcelIdAddressPairingsHelper();

  sendSuccessResponse(res, result, "Parcel ID address pairings generated and stored successfully");
}, true);

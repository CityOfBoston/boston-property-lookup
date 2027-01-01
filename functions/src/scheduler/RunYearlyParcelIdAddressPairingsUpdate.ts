/**
 * Schedule cloud function that rebuilds parcelId / address pairings
 * at the start of every year so search includes the new FY/quarter Layer 13 rows.
 *
 * Runs the same helper as the internal HTTPS endpoint, in this process.
 * Do not mock an HTTP call: the HTTPS handler requires EXTERNAL_API_TOKEN, and
 * a missing Bearer header returns 401 Unauthorized API key.
 */

import {onSchedule} from "firebase-functions/v2/scheduler";
import {generateAndStoreParcelIdAddressPairingsHelper} from "../https/GenerateAndStoreParcelIdAddressPairings";

export const runYearlyParcelIdAddressPairingsUpdate = onSchedule(
  {
    schedule: "0 0 1 1 *", // Run at midnight on January 1st every year
    timeZone: "America/New_York",
    // Citywide Layer 13 pagination takes minutes. Scheduled functions cap at
    // 1800s (HTTPS batch can use 3600s). 1GiB matches the pairings HTTPS job.
    // The previous 60s / 256MiB defaults cannot finish a full search-index rebuild.
    timeoutSeconds: 1800,
    memory: "1GiB",
  },
  async () => {
    console.log("[RunYearlyParcelIdAddressPairingsUpdate] Scheduled function triggered");

    try {
      const result = await generateAndStoreParcelIdAddressPairingsHelper();
      console.log(
        "[RunYearlyParcelIdAddressPairingsUpdate] Successfully completed yearly update",
        result,
      );
    } catch (error) {
      console.error("[RunYearlyParcelIdAddressPairingsUpdate] Error in yearly update process:", error);
      throw error;
    }
  }
);

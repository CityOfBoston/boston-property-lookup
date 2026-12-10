/**
 * Firebase Cloud Functions entrypoint for Boston Property Lookup.
 *
 * Callables serve the SPA (property fetch, pairings download, PDF generate, feedback).
 * HTTPS endpoints cover public PDF download plus internal pairings rebuild / feedback export.
 * Scheduler refreshes the citywide parcel/address search index on January 1.
 *
 * Catalog and behavior: docs/reference/cloud-functions.md, docs/architecture/backend.md.
 */

// Initialize Firebase Admin SDK
import * as admin from "firebase-admin";

// Initialize the app if it hasn't been initialized already
if (!admin.apps.length) {
  admin.initializeApp();
}

// Callable functions (Firebase client SDK)
import {storePropertyFeedback} from "./callable/StorePropertyFeedback";
import {fetchPropertyDetailsByParcelId} from "./callable/FetchPropertyDetailsByParcelId";
import {fetchPropertySummariesByParcelIds} from "./callable/FetchPropertySummariesByParcelIds";
import {getCurrentParcelIdAddressPairings} from "./callable/GetCurrentParcelIdAddressPairings";
import {generatePdf} from "./callable/GeneratePdf";
import {fetchMasterParcelOverviewByParcelId} from "./callable/FetchMasterParcelOverviewByParcelId";

// HTTPS functions (public downloadPdf; internal token for pairings + feedback export)
import {generateAndStoreParcelIdAddressPairings} from "./https/GenerateAndStoreParcelIdAddressPairings";
import {downloadPdf} from "./https/DownloadPdf";
import {exportFeedback} from "./https/ExportFeedback";

// Scheduler: yearly search-index rebuild (see docs/operations/pairings-refresh.md)
import {runYearlyParcelIdAddressPairingsUpdate} from "./scheduler/RunYearlyParcelIdAddressPairingsUpdate";

export {
  storePropertyFeedback,
  fetchPropertyDetailsByParcelId,
  fetchPropertySummariesByParcelIds,
  fetchMasterParcelOverviewByParcelId,
  getCurrentParcelIdAddressPairings,
  generatePdf,
  generateAndStoreParcelIdAddressPairings,
  downloadPdf,
  exportFeedback,
  runYearlyParcelIdAddressPairingsUpdate,
};

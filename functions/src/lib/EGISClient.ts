/**
 * Boston Assessing fiscal year + data half for EGIS filters.
 *
 * FY naming matches the frontend: July 1–June 30, named by ending calendar year.
 * - Jan–Jun → quarter "3" (actual tax bill data → Layer 12)
 * - Jul–Dec → quarter "1" (preliminary tax data → Layer 14), FY = calendarYear + 1
 *
 * See docs/domain/fiscal-year-and-taxes.md and docs/domain/egis-data.md.
 *
 * @param date The date to determine fiscal year and quarter for
 * @return Object containing year and quarter ("1" | "3")
 */
export function getFiscalYearAndQuarter(date: Date): { year: number; quarter: string } {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed: 0=Jan, 6=July

  // Before July 1: still in FY named for this calendar year; use actual (Q3) tax layer.
  if (month < 6) {
    return {year, quarter: "3"};
  }

  // On/after July 1: new FY (next calendar year's number); use preliminary (Q1) tax layer.
  return {year: year + 1, quarter: "1"};
}

/**
 * Client for Boston EGIS Assessing Online Data MapServer.
 *
 * Reads parcel geometry, owners, attributes, taxes, master/child (Layer 15), and
 * citywide address rows (Layer 13) used for the search pairings index.
 * Layer temporal-field patterns are documented in the TEMPORAL FIELD PATTERNS block below.
 * Narrative: docs/domain/egis-data.md.
 */

import {PropertyDetailsData, PropertyDetails} from "../types";
const baseUrl = process.env.EGIS_API_URL;
const geomertricDataLayerUrl = `${baseUrl}/0`;

// gisportal / Imperva reject a missing User-Agent and Node's default "node".
// City convention: cob-<app>/<version> (<contact>; <purpose>).
const EGIS_USER_AGENT = "cob-assessing-properties/1.0 (assessing@boston.gov; property lookup)";
const EGIS_FETCH_TIMEOUT_MS = 15000;

/**
 * Fetch an EGIS URL with an explicit User-Agent and timeout.
 * Used for MapServer query and export calls only.
 *
 * @param url Fully qualified EGIS URL.
 * @return Fetch response.
 */
async function egisFetch(url: string): Promise<Response> {
  return fetch(url, {
    headers: {"User-Agent": EGIS_USER_AGENT},
    signal: AbortSignal.timeout(EGIS_FETCH_TIMEOUT_MS),
  });
}

/**
 * TEMPORAL FIELD PATTERNS BY LAYER:
 * 
 * Layers with fiscal_year + quarter:
 * - Layer 6: Residential Property Attributes (fiscal_year, quarter)
 * - Layer 7: Current Owners (fiscal_year, quarter)
 * - Layer 9: Condo Attributes (fiscal_year, quarter)
 * - Layer 10: Outbuildings (fiscal_year, quarter)
 * - Layer 15: Master Parcel lookup (fiscal_year, quarter)
 * 
 * Layers with fiscal_year only (NO quarter):
 * - Layer 5: Value History (fiscal_year)
 * - Layer 13: Real Estate (fiscal_year)
 * 
 * Layers with different year field name (NO quarter):
 * - Layer 12: Taxes (bill_year) - Third Quarter (Q3) data only
 * - Layer 14: Preliminary Taxes (bill_year) - First Quarter (Q1) data only
 * 
 * Layers with NO temporal fields:
 * - Layer 0: Geometry (static/current data)
 * - Layer 11: Sales (uses dates: latest_sales_date)
 * 
 * Tax Data Layer Selection Logic:
 * - Q1 (July 1 - December 31): Use Layer 14 (Preliminary Taxes) with estimated values
 * - Q3 (January 1 - June 30): Use Layer 12 (Taxes) with actual tax bill data
 */

/**
 * EGIS Schema Layer 5: Value History
 * parcel_id,fiscal_year,assessed_value,land_use
 */
const valueHistoryDataLayerUrl = `${baseUrl}/5`;
/**
 * EGIS Schema Layer 6: Residential Property Attributes
 * parcel_id, fiscal_year, quarter, line_number, composite_land_use, 
 * building_style, bedrooms, full_bath, half_bath, other_fixtures, 
 * bath_style_1, bath_style_2, bath_style_3, kitchens, kitchen_style_1, 
 * kitchen_style_2, kitchen_style_3, fireplaces, ac_type, heat_type,
 * interior_condition, interior_finish, view_, grade, num_of_parking_spots,
 * year_built, story_height, roof_cover, roof_structure, exterior_condition,
 * exterior_finish, foundation
 */
const residentialPropertyAttributesDataLayerUrl = `${baseUrl}/6`;
/**
 * EGIS Schema Layer 7: Current Owners
 * parcel_id,fiscal_year,quarter,parcel_id,seqno,owner_name
 */
const currentOwnersDataLayerUrl = `${baseUrl}/7`;
/**
 * EGIS Schema Layer 9: Condo Attributes
 * parcel_id, fiscal_year, quarter, composite_land_use, building_style, 
 * orientation, corner_unit, floor, rooms, bedrooms, bedroom_type, full_bath, 
 * half_bath, other_fixtures, bath_style_1, bath_style_2, bath_style_3, 
 * kitchens, kitchen_type, kitchen_style_1, kitchen_style_2, kitchen_style_3, 
 * fireplaces, penthouse_unit, ac_type, heat_type, interior_condition, 
 * interior_finish, view_, grade, num_of_parking_spots, parking_ownership, 
 * parking_type, tandem_parking, complex, year_built, story_height, roof_cover, 
 * roof_structure, exterior_condition, exterior_finish, foundation
 */
const condoAttributesDataLayerUrl = `${baseUrl}/9`;
/**
 * EGIS Schema Layer 10: Outbuildings
 * parcel_id,fiscal_year,quarter,tot_units,quality,condition,code
 */
const outbuildingsDataLayerUrl = `${baseUrl}/10`;
/**
 * EGIS Schema Layer 11: Sales
 * parcel_id,latest_sales_date,latest_sales_price,latest_bkgpcert
 */
const salesDataLayerUrl = `${baseUrl}/11`;
/**
 * EGIS Schema Layer 12: Taxes (Third Quarter - Q3)
 * parcel_id,bill_year,bill_number,total_assessed_value,gross_re_tax,resex_amt,
 * resex_value,net_re_tax,personal_ex_type_1,personal_ex_amt_1,
 * personal_ex_type_2,personal_ex_amt_2,cpa_tax,personal_exemption_flag,
 * persexempt_total,net_tax,total_billed_amt,residential_exemption_flag,
 * _38d_fine, street_betterment, bid_downtown, bid_greenway, bid_new_market
 * 
 * Field Mappings:
 * - _38d_fine: 38D Fine amount (optional, can be null)
 * - street_betterment: Street betterment charges (optional, can be null)
 * - bid_downtown: BID Downtown assessment (optional, can be null)
 * - bid_greenway: BID Greenway assessment (optional, can be null)
 * - bid_new_market: BID New Market assessment (optional, can be null)
 */
const taxesDataLayerUrl = `${baseUrl}/12`;
/**
 * EGIS Schema Layer 13: Real Estate
 * parcel_id,fiscal_year,quarter,street_number,street_number_suffix,street_name,
 * apt_unit,city,location_zip_code,land_use,residential_exemption_flag,
 * property_type,property_class_description,property_code_description, living_area,
 * gross_area, land_area, owner, owner_mail_addressee, owner_mail_street_address, 
 * owner_mail_city_and_state, owner_mail_zip_code
 */
const realEstateDataLayerUrl = `${baseUrl}/13`;
/**
 * EGIS Schema Layer 14: Preliminary Taxes (First Quarter - Q1)
 * parcel_id,bill_year,re_tax (Estimated Tax),cpa_tax (Community Preservation Amount),
 * preliminary_tax (Estimated Total First Half),residential_exemption_flag,personal_exemption_flag,
 * downtown_bid_amt,greenway_bid_amt,new_market_bid_amt
 * 
 * Field Mappings:
 * - re_tax: Estimated Tax for first half (maps to estimatedTotalFirstHalf)
 * - cpa_tax: Community Preservation Amount
 * - preliminary_tax: Additional preliminary tax field
 * - residential_exemption_flag: Residential exemption indicator (available in both layers)
 * - personal_exemption_flag: Personal exemption indicator (available in both layers)
 * - downtown_bid_amt: BID Downtown assessment (optional, can be null)
 * - greenway_bid_amt: BID Greenway assessment (optional, can be null)
 * - new_market_bid_amt: BID New Market assessment (optional, can be null)
 */
const preliminaryTaxesDataLayerUrl = `${baseUrl}/14`;
/**
 * EGIS Schema Layer 15: Master Parcel lookup
 * Rows exist per parcel per fiscal_year/quarter: parcel_id and master_parcel_id.
 * Self-reference (parcel_id === master_parcel_id) is the master or standalone row;
 * parcel_id !== master_parcel_id means that parcel is a child of master_parcel_id.
 *
 * Fields: OBJECTID, fiscal_year, quarter, master_parcel_id, parcel_id, address,
 * street_number, street_number_suffix, street_name, apt_unit, owner_name
 */
const masterParcelChildrenDataLayerUrl = `${baseUrl}/15`;

// Type definitions for ArcGIS Feature and response data
interface ArcGISFeature {
    attributes: Record<string, any>;
    geometry?: any;
}

// Response type for EGIS API queries, transfer limit as buffer
type EGISQueryResponse = {
    features?: ArcGISFeature[];
    exceededTransferLimit?: boolean;
    error?: {code?: number; message?: string};
}

/** Normalize parcel ID to 10-digit string so Layer 15 lookups match regardless of leading zeros or number type. */
function normalizeParcelId(id: string | number | undefined | null): string {
  if (id === undefined || id === null) return "";
  const digits = String(id).replace(/\D/g, "");
  return digits.padStart(10, "0").slice(-10);
}

function appendLayer15FiscalFilter(
  whereClause: string,
  fiscalYearAndQuarter?: { year: number; quarter: string }
): string {
  if (!fiscalYearAndQuarter) return whereClause;
  return `${whereClause} AND fiscal_year=${fiscalYearAndQuarter.year} AND quarter=${fiscalYearAndQuarter.quarter}`;
}

function filterLayer15Features(features: ArcGISFeature[]): ArcGISFeature[] {
  return filterForHighestFiscalYearAndQuarter(features, { yearField: "fiscal_year", hasQuarter: true });
}

/** Latest Q3 assessed value per parcel from Layer 12 (bill_year, no quarter field). */
async function fetchLatestAssessedValuesFromLayer12(parcelIds: string[]): Promise<Map<string, number>> {
  const valueMap = new Map<string, number>();
  const normalizedIds = [...new Set(parcelIds.map(normalizeParcelId).filter(Boolean))];
  if (!normalizedIds.length) return valueMap;

  const batchSize = 50;
  for (let i = 0; i < normalizedIds.length; i += batchSize) {
    const batchIds = normalizedIds.slice(i, i + batchSize);
    const parcelIdConditions = batchIds.map((id) => `parcel_id='${id}'`).join(" OR ");
    const taxesQuery = `?where=(${parcelIdConditions})&outFields=parcel_id,bill_year,total_assessed_value&returnGeometry=false&f=json`;
    try {
      const taxesFeatures = filterForHighestFiscalYearAndQuarter(
        await fetchEGISData(taxesDataLayerUrl, taxesQuery),
        { yearField: "bill_year", hasQuarter: false }
      );
      for (const f of taxesFeatures) {
        const pid = normalizeParcelId(f.attributes.parcel_id);
        if (pid) {
          valueMap.set(pid, f.attributes.total_assessed_value || 0);
        }
      }
    } catch (error) {
      console.log("[EGISClient] Error fetching Layer 12 assessed values for batch:", error);
    }
  }

  return valueMap;
}

/**
 * Abstract function that handles pagination for the EGIS API to ensure all data is retreived when using queries.
 *
 * @param url The proper layer URL to make the request to.
 * @param query The query to make the request with.
 * @return The data from the request.
 */
const fetchEGISData = async (url: string, query: string): Promise<ArcGISFeature[]> => {
  console.log(`[EGISClient] Starting fetchEGISData with URL: ${url}`);
  console.log(`[EGISClient] Query: ${query}`);

  const allFeatures: ArcGISFeature[] = [];
  let resultOffset = 0;
  const recordCount = 1000; // Fixed chunk size to avoid memory issues
  let requestCount = 0;
  const maxRetries = 3;

  try {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      requestCount++;
      const paginatedQuery = `${query}&resultOffset=${resultOffset}&resultRecordCount=${recordCount}`;
      const fullUrl = `${url}/query${paginatedQuery}`;

      console.log(`[EGISClient] Making request #${requestCount} with offset ${resultOffset}`);

      let retryCount = 0;
      let response;
      let data;

      // Retry logic for failed requests
      while (retryCount < maxRetries) {
        try {
          response = await egisFetch(fullUrl);
          if (response.ok) {
            data = await response.json() as EGISQueryResponse;
            // ArcGIS often returns HTTP 200 with `{ error: ... }` and no features.
            // Treating that as success used to end pagination early and store a
            // partial pairings file (e.g. 8k–9k instead of ~185k).
            if (data.error) {
              throw new Error(
                `EGIS denied/error response: ${data.error.message || JSON.stringify(data.error)}`
              );
            }
            break;
          }
          // 403 HTML from gisportal is the usual failure when the request is blocked.
          console.error(`[EGISClient] EGIS HTTP ${response.status} for ${fullUrl}`);
          retryCount++;
          await new Promise((resolve) => setTimeout(resolve, 1000 * retryCount)); // Exponential backoff
        } catch (error) {
          console.error(`[EGISClient] Request attempt ${retryCount + 1} failed:`, error);
          retryCount++;
          if (retryCount === maxRetries) throw error;
          await new Promise((resolve) => setTimeout(resolve, 1000 * retryCount));
        }
      }

      if (!response?.ok || !data || data.error) {
        throw new Error(`Failed to fetch data after ${maxRetries} retries`);
      }

      const features = data.features || [];
      if (features.length === 0) {
        // Empty first page can be a real zero-result query. An empty later page
        // after we were still paging (resultOffset > 0) is a failed/denied fetch,
        // not end-of-data — abort so callers do not store truncated pairings.
        if (resultOffset > 0) {
          throw new Error(
            `EGIS pagination stopped unexpectedly at offset ${resultOffset} ` +
            `(already fetched ${allFeatures.length} features)`
          );
        }
        break;
      }

      // Process features in smaller batches to avoid memory issues
      const batchSize = 100;
      for (let i = 0; i < features.length; i += batchSize) {
        const batch = features.slice(i, i + batchSize);
        allFeatures.push(...batch);
      }

      console.log(`[EGISClient] Processed ${features.length} features, total: ${allFeatures.length}`);

      if (!data.exceededTransferLimit) {
        break; // No more pages to fetch
      }

      resultOffset += features.length;
    }

    console.log(`[EGISClient] Completed. Total features: ${allFeatures.length}, Requests: ${requestCount}`);
    return allFeatures;
  } catch (error) {
    console.error("[EGISClient] Error in fetchEGISData:", error);
    throw error;
  }
};

/**
 * Helper function to filter results for the highest fiscal year and quarter.
 * This is used when no specific date is provided and we want the most recent data.
 * 
 * Supports different field name patterns:
 * - fiscal_year + quarter (Layers 6, 7, 9, 10, 13)
 * - fiscal_year only (Layer 5)
 * - bill_year (Layer 12)
 *
 * @param features Array of ArcGIS features to filter
 * @param options Optional configuration for field names
 * @return Filtered array with only the highest fiscal year and quarter entries
 */
function coerceYearFieldValue(value: unknown): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : parseInt(String(value), 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * When multiple parcels appear in one result set, take the latest year **per parcel_id** — not one
 * global max year. Otherwise a single row with a newer fiscal_year causes every other parcel's rows
 * to be dropped (e.g. empty master parcel overview when Layer 15 is partially updated).
 */
function filterForHighestFiscalYearAndQuarter(
  features: ArcGISFeature[], 
  options?: { yearField?: string; hasQuarter?: boolean }
): ArcGISFeature[] {
  if (!features?.length) return [];

  const yearField = options?.yearField || 'fiscal_year';
  const hasQuarter = options?.hasQuarter !== false; // Default to true

  try {
    const withParcelId = features.filter((f) => {
      const raw = f.attributes?.parcel_id;
      return raw !== null && raw !== undefined && String(raw).trim() !== "";
    });
    const withoutParcelId = features.filter((f) => {
      const raw = f.attributes?.parcel_id;
      return raw === null || raw === undefined || String(raw).trim() === "";
    });

    const filterGroup = (group: ArcGISFeature[]): ArcGISFeature[] => {
      if (!group.length) return [];
      let maxYear = 0;
      let maxQuarter = 0;
      for (const feature of group) {
        const year = coerceYearFieldValue(feature.attributes?.[yearField]);
        const quarter = hasQuarter ? (parseInt(String(feature.attributes?.quarter), 10) || 0) : 0;
        if (year > maxYear || (year === maxYear && quarter > maxQuarter)) {
          maxYear = year;
          maxQuarter = quarter;
        }
      }
      return group.filter((f) => {
        const y = coerceYearFieldValue(f.attributes?.[yearField]);
        const q = hasQuarter ? (parseInt(String(f.attributes?.quarter), 10) || 0) : 0;
        if (y !== maxYear) return false;
        if (!hasQuarter) return true;
        return q === maxQuarter;
      });
    };

    let result: ArcGISFeature[] = [];

    if (withParcelId.length > 0) {
      const byParcel = new Map<string, ArcGISFeature[]>();
      for (const f of withParcelId) {
        const pid = normalizeParcelId(f.attributes.parcel_id);
        if (!pid) continue;
        const arr = byParcel.get(pid) ?? [];
        arr.push(f);
        byParcel.set(pid, arr);
      }
      for (const [, group] of byParcel) {
        result.push(...filterGroup(group));
      }
    }

    if (withoutParcelId.length > 0) {
      result.push(...filterGroup(withoutParcelId));
    }

    if (hasQuarter) {
      console.log(`[EGISClient] Filtered ${features.length} features to ${result.length} (per-parcel latest ${yearField}/quarter where parcel_id present)`);
    } else {
      console.log(`[EGISClient] Filtered ${features.length} features to ${result.length} (per-parcel latest ${yearField} where parcel_id present)`);
    }
    return result;
  } catch (error) {
    console.error("[EGISClient] Error in filterForHighestFiscalYearAndQuarter:", error);
    return features; // Return original array in case of error
  }
}

/**
 * Build display names for all current-owner rows (Layer 7), in seqno order.
 * Matches the per-parcel list used in property details when multiple `owner_name` rows exist.
 */
function ownerNamesFromCurrentOwnerFeatures(features: ArcGISFeature[]): string[] {
  if (!features?.length) return [];
  const ordered = [...features].sort(
    (a, b) =>
      (Number(a.attributes?.seqno) || 0) - (Number(b.attributes?.seqno) || 0)
  );
  return ordered
    .map((f) => toCamelCase(f.attributes?.owner_name) || "")
    .filter(Boolean);
}

/**
 * Helper function to prioritize values from multiple data layers.
 * Priority order: residential attributes > condo attributes
 * Returns the first value that is not null, undefined, or an empty string (but allows 0 for numbers).
 *
 * @param residentialValue Value from residential attributes layer (highest priority)
 * @param condoValue Value from condo attributes layer (lower priority)
 * @return The prioritized value
 */
function prioritizeValue<T>(residentialValue: T | null | undefined, condoValue: T | null | undefined): T | null | undefined {
  const isValid = (v: any) => v !== null && v !== undefined && (typeof v === "number" ? true : v !== "");
  if (isValid(residentialValue)) return residentialValue;
  if (isValid(condoValue)) return condoValue;
  return undefined;
}

/**
 * Helper to construct full address from fields
 */
function constructFullAddress(attrs: Record<string, any>): string {
  // Get and trim all parts, and apply proper case to each
  const stNum = attrs.street_number ? String(attrs.street_number).trim() : "";
  const stNumSuffix = attrs.street_number_suffix ? String(attrs.street_number_suffix).trim() : "";
  const stName = attrs.street_name ? toProperCase(String(attrs.street_name).trim()) : "";
  const unitNum = attrs.apt_unit ? String(attrs.apt_unit).trim() : "";
  const city = attrs.city ? (String(attrs.city).trim() === "=" ? "Boston" : toProperCase(String(attrs.city).trim())) : "";
  const zip = attrs.location_zip_code ? String(attrs.location_zip_code).trim() : "";

  // Compose street number (may be a range)
  let fullStreetNumber = stNum;
  if (stNumSuffix && stNumSuffix !== stNum) {
    fullStreetNumber = `${stNum}-${stNumSuffix}`;
  }

  // Compose street address
  let address = fullStreetNumber;
  if (stName) address += (address ? " " : "") + stName;
  if (unitNum) address += ` #${unitNum}`;
  // Always add comma before city if city is present
  if (city) address += `, ${city}`;
  if (zip) address += `, ${zip}`;

  return address || "Address not available";
}

// Basic proper case function for text
function toProperCase(str: string | undefined | null | any): string {
  // Handle non-string values
  if (str === null || str === undefined) return "";
  
  // Convert to string if not already
  const strValue = typeof str === 'string' ? str : String(str);
  
  if (!strValue || strValue.trim() === "") return "";

  // If all uppercase and short (likely an abbreviation), keep as is
  if (/^[A-Z0-9 .,'&-]+$/.test(strValue) && strValue.length <= 6) return strValue;

  // Basic proper case
  return strValue.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

// Convert string to camel case (capitalize first letter of each word)
function toCamelCase(str: string | undefined | null | any): string {
  // Handle non-string values
  if (str === null || str === undefined) return "";
  
  // Convert to string if not already
  const strValue = typeof str === 'string' ? str : String(str);
  
  if (!strValue || strValue.trim() === "") return "";

  // If all uppercase and short (likely an abbreviation), keep as is
  if (/^[A-Z0-9 .,'&-]+$/.test(strValue) && strValue.length <= 6) return strValue;

  // First split only by spaces to handle multi-word names
  return strValue.toLowerCase()
    .split(" ")
    .map((part) =>
      // For each part (which might contain hyphens or apostrophes),
      // split by word boundaries but preserve special characters
      part.replace(/\b\w+\b/g, (word) => word.charAt(0).toUpperCase() + word.slice(1))
    )
    .join(" ");
}

/**
 * Helper to parse a string like 'XXX - XXXXXX XXX XXXX' and return the portion after the last ' - '.
 * If the format is not matched, returns the original string trimmed. Handles null/undefined/empty gracefully.
 * Also applies proper case formatting to the result.
 * @param value The input string
 * @return The portion after the last ' - ', or the original string trimmed, with proper case applied
 */
export function parseAfterDash(value: string | null | undefined | any): string {
  if (value === null || value === undefined) return "";
  
  // Convert to string if not already
  const strValue = typeof value === 'string' ? value : String(value);
  
  if (!strValue || strValue.trim() === "") return "";
  
  const idx = strValue.indexOf(" - ");
  const result = idx !== -1 ? strValue.slice(idx + 3).trim() : strValue.trim();
  return toProperCase(result);
}

/**
 * Helper function to get all parcelId and full address pairings for all properties in Boston.
 * Uses Layer 13 (Real Estate) for the current fiscal year/quarter so newly created
 * parcels (not yet present on Layer 0) are included in search.
 *
 * @return A list of objects with parcelId and full address.
 */
export const fetchAllParcelIdAddressPairingsHelper = async (): Promise<{parcelId: string, fullAddress: string}[]> => {
  console.log("[EGISClient] Starting fetchAllParcelIdAddressPairings");

  const {year, quarter} = getFiscalYearAndQuarter(new Date());
  const outFields = "parcel_id,fiscal_year,quarter,street_number,street_number_suffix,street_name,apt_unit,city,location_zip_code";
  const query = `?where=fiscal_year=${year} AND quarter=${quarter}&outFields=${outFields}&returnGeometry=false&f=json`;

  console.log(`[EGISClient] Parcel ID address pairings FY${year} Q${quarter}`);
  console.log(`[EGISClient] Parcel ID address pairings query: ${query}`);
  console.log(`[EGISClient] Full parcel ID address pairings URL: ${realEstateDataLayerUrl}/query${query}`);

  const features = await fetchEGISData(realEstateDataLayerUrl, query);

  console.log(`[EGISClient] Fetched ${features.length} Layer 13 features for pairings`);

  // One pairing per parcel (Layer 13 can theoretically return duplicate parcel rows).
  const byParcelId = new Map<string, {parcelId: string, fullAddress: string}>();
  for (const feature of features) {
    const parcelId = normalizeParcelId(feature.attributes.parcel_id);
    if (!parcelId || byParcelId.has(parcelId)) continue;
    byParcelId.set(parcelId, {
      parcelId,
      fullAddress: constructFullAddress(feature.attributes),
    });
  }

  const result = Array.from(byParcelId.values());
  console.log(`[EGISClient] fetchAllParcelIdAddressPairings completed. Returning ${result.length} pairings`);
  return result;
};

/**
 * Helper function to get property summaries - parcelId, full address, all current owner names, and assessed value.
 * Combines data from multiple layers:
 * - Layer 13 (Real Estate) for address fields and property type info
 * - Layer 7 (Current Owners) for all `owner_name` rows for the parcel (ordered by `seqno`)
 * - Layer 12 (Taxes) for assessed value (total_assessed_value)
 *
 * @param parcelIds Array of parcel IDs to search for.
 * @param fiscalYearAndQuarter Optional fiscal year and quarter for data filtering.
 * @return Array of property summary objects with parcelId, fullAddress, owners, and assessedValue.
 */
export const fetchPropertySummariesByParcelIdsHelper = async (
  parcelIds: string[],
  fiscalYearAndQuarter?: { year: number; quarter: string }
): Promise<Array<{parcelId: string, fullAddress: string, owners: string[], assessedValue: number, isMasterParcel: boolean, masterParcelId: string | null}>> => {
  console.log(`[EGISClient] Starting fetchPropertySummariesByParcelIds for ${parcelIds.length} parcelIds`);

  if (fiscalYearAndQuarter) {
    console.log(`[EGISClient] Using fiscal year: ${fiscalYearAndQuarter.year}, quarter: ${fiscalYearAndQuarter.quarter}`);
  } else {
    console.log("[EGISClient] No fiscal year/quarter specified, using latest available data");
  }

  // Batch parcel IDs to avoid URL length limits (ArcGIS REST API typically has ~2000 char limit)
  // Each parcel_id='XXXXXXXXXX' OR is ~25 chars, so 50 IDs = ~1250 chars (safe limit)
  const batchSize = 50;
  const batches: string[][] = [];
  for (let i = 0; i < parcelIds.length; i += batchSize) {
    batches.push(parcelIds.slice(i, i + batchSize));
  }

  console.log(`[EGISClient] Split ${parcelIds.length} parcel IDs into ${batches.length} batches of max ${batchSize}`);

  try {
    // Process all batches in parallel for better performance
    const batchPromises = batches.map(async (batchIds) => {
      // Build OR query for this batch of parcel IDs
      const parcelIdConditions = batchIds.map((id) => `parcel_id='${id}'`).join(" OR ");

      // Fetch address data from Layer 13 (Real Estate)
      let addressWhereClause = `(${parcelIdConditions})`;
      if (fiscalYearAndQuarter) {
        addressWhereClause += ` AND fiscal_year=${fiscalYearAndQuarter.year} AND quarter=${fiscalYearAndQuarter.quarter}`;
      }
      const addressOutFields = 'parcel_id,fiscal_year,quarter,street_number,street_number_suffix,street_name,apt_unit,city,location_zip_code';
      const addressQuery = `?where=${addressWhereClause}&outFields=${addressOutFields}&returnGeometry=false&f=json`;
      let addressFeatures = await fetchEGISData(realEstateDataLayerUrl, addressQuery);
      if (!fiscalYearAndQuarter) {
        addressFeatures = filterForHighestFiscalYearAndQuarter(addressFeatures);
      }

      let ownersWhereClause = `(${parcelIdConditions})`;
      if (fiscalYearAndQuarter) {
        ownersWhereClause += ` AND fiscal_year=${fiscalYearAndQuarter.year} AND quarter=${fiscalYearAndQuarter.quarter}`;
      }
      const ownersOutFields = 'parcel_id,fiscal_year,quarter,seqno,owner_name';
      const ownersQuery = `?where=${ownersWhereClause}&outFields=${ownersOutFields}&returnGeometry=false&f=json`;
      let ownersFeatures = await fetchEGISData(currentOwnersDataLayerUrl, ownersQuery);
      if (!fiscalYearAndQuarter) {
        ownersFeatures = filterForHighestFiscalYearAndQuarter(ownersFeatures);
      }

      let taxesWhereClause = `(${parcelIdConditions})`;
      let taxLayerUrl = taxesDataLayerUrl;
      let useLayer14 = false;

      if (fiscalYearAndQuarter) {
        taxesWhereClause += ` AND bill_year=${fiscalYearAndQuarter.year}`;
        if (fiscalYearAndQuarter.quarter === "1") {
          taxLayerUrl = preliminaryTaxesDataLayerUrl;
          useLayer14 = true;
        }
      }

      const taxesOutFields = 'parcel_id,bill_year,total_assessed_value';
      const taxesQuery = `?where=${taxesWhereClause}&outFields=${taxesOutFields}&returnGeometry=false&f=json`;
      let taxesFeatures = await fetchEGISData(taxLayerUrl, taxesQuery);
      
      // Filter taxes for highest bill year if not specified
      if (!fiscalYearAndQuarter) {
        taxesFeatures = filterForHighestFiscalYearAndQuarter(taxesFeatures, { yearField: 'bill_year', hasQuarter: false });
      }

      // For Q1, fetch the previous year's assessed values from Layer 12
      let previousYearValueMap = new Map<string, number>();
      if (useLayer14 && fiscalYearAndQuarter) {
        const previousYearQuery = `?where=(${parcelIdConditions}) AND bill_year=${fiscalYearAndQuarter.year - 1}&outFields=parcel_id,total_assessed_value&returnGeometry=false&f=json`;
        try {
          const previousYearFeatures = await fetchEGISData(taxesDataLayerUrl, previousYearQuery);
          previousYearValueMap = new Map(
            previousYearFeatures.map(f => [normalizeParcelId(f.attributes.parcel_id), f.attributes.total_assessed_value || 0])
          );
        } catch (error) {
          console.log(`[EGISClient] Error fetching previous year assessed values for batch:`, error);
        }
      }

      // Query Layer 15 to determine master/child relationships
      let masterParcelWhereClause = `(${parcelIdConditions})`;
      masterParcelWhereClause = appendLayer15FiscalFilter(masterParcelWhereClause, fiscalYearAndQuarter);
      const masterParcelOutFields = "parcel_id,fiscal_year,quarter,master_parcel_id";
      const masterParcelQuery = `?where=${masterParcelWhereClause}&outFields=${masterParcelOutFields}&returnGeometry=false&f=json`;
      let masterParcelFeatures = await fetchEGISData(masterParcelChildrenDataLayerUrl, masterParcelQuery);
      if (!fiscalYearAndQuarter) {
        masterParcelFeatures = filterLayer15Features(masterParcelFeatures);
      }

      // Also check if any of these parcels are master parcels (have children pointing to them)
      const masterCheckConditions = batchIds.map((id) => `master_parcel_id='${id}'`).join(" OR ");
      let masterCheckWhereClause = `(${masterCheckConditions})`;
      masterCheckWhereClause = appendLayer15FiscalFilter(masterCheckWhereClause, fiscalYearAndQuarter);
      const masterCheckQuery = `?where=${masterCheckWhereClause}&outFields=master_parcel_id,parcel_id,fiscal_year,quarter&returnGeometry=false&f=json`;
      let masterCheckFeatures = await fetchEGISData(masterParcelChildrenDataLayerUrl, masterCheckQuery);
      if (!fiscalYearAndQuarter) {
        masterCheckFeatures = filterLayer15Features(masterCheckFeatures);
      }

      return {
        addressFeatures,
        ownersFeatures,
        taxesFeatures,
        previousYearValueMap,
        useLayer14,
        masterParcelFeatures,
        masterCheckFeatures,
      };
    });

    // Wait for all batches to complete
    const batchResults = await Promise.all(batchPromises);
    console.log(`[EGISClient] Completed ${batchResults.length} batch requests`);

    // Combine all batch results into single maps
    const addressMap = new Map<string, any>();
    const ownerFeaturesByParcel = new Map<string, ArcGISFeature[]>();
    const valueMap = new Map<string, number>();
    const childToMasterMap = new Map<string, string>();
    const confirmedMasters = new Set<string>();

    for (const batch of batchResults) {
      for (const f of batch.addressFeatures) {
        addressMap.set(normalizeParcelId(f.attributes.parcel_id), f.attributes);
      }
      for (const f of batch.ownersFeatures) {
        const pid = normalizeParcelId(f.attributes.parcel_id);
        if (!pid) continue;
        const list = ownerFeaturesByParcel.get(pid) ?? [];
        list.push(f);
        ownerFeaturesByParcel.set(pid, list);
      }
      for (const f of batch.taxesFeatures) {
        const pid = normalizeParcelId(f.attributes.parcel_id);
        const assessedValue = batch.useLayer14
          ? (batch.previousYearValueMap.get(pid) || 0)
          : (f.attributes.total_assessed_value || 0);
        valueMap.set(pid, assessedValue);
      }

      // Merge master parcel relationship data from Layer 15 (use normalized IDs so 0500815020 matches 500815020)
      for (const f of batch.masterParcelFeatures) {
        const pid = normalizeParcelId(f.attributes.parcel_id);
        const mid = normalizeParcelId(f.attributes.master_parcel_id);
        if (pid !== mid) {
          childToMasterMap.set(pid, mid);
        }
      }
      for (const f of batch.masterCheckFeatures) {
        const mid = normalizeParcelId(f.attributes.master_parcel_id);
        const pid = normalizeParcelId(f.attributes.parcel_id);
        if (pid !== mid) {
          confirmedMasters.add(mid);
        }
      }
    }

    // Combine data in the original order; use normalized ID for all lookups (Layer 15 and other layers)
    const results = parcelIds.map((parcelId) => {
      const nid = normalizeParcelId(parcelId);
      const isChild = childToMasterMap.has(nid);
      const isMaster = confirmedMasters.has(nid);
      return {
        parcelId,
        fullAddress: addressMap.has(nid) ? constructFullAddress(addressMap.get(nid)!) : "Address not available",
        owners: ownerNamesFromCurrentOwnerFeatures(ownerFeaturesByParcel.get(nid) ?? []),
        assessedValue: valueMap.get(nid) || 0,
        isMasterParcel: isMaster && !isChild,
        masterParcelId: isChild ? childToMasterMap.get(nid)! : null,
      };
    });

    console.log(
      `[EGISClient] Found ${results.length} property summaries (${addressMap.size} addresses, ${ownerFeaturesByParcel.size} parcels with owner rows, ${valueMap.size} values)`
    );
    return results;
  } catch (error) {
    console.error("[EGISClient] Error fetching property summaries:", error);
    return [];
  }
};

/**
 * Helper function to get a property summary - parcelId, full address, owner and assessed value for the current year given a parcelId.
 * Combines data from multiple layers:
 * - Layer 13 (Real Estate) for address fields and property type info
 * - Layer 7 (Current Owners) for owner information
 * - Layer 12 (Taxes) for assessed value (total_assessed_value)
 *
 * @param parcelId The parcel ID to search for.
 * @return A property summary object with parcelId, fullAddress, owner, and assessedValue.
 */
export const fetchPropertySummaryByParcelIdHelper = async (parcelId: string): Promise<{parcelId: string, fullAddress: string, owner: string, assessedValue: number} | null> => {
  console.log(`[EGISClient] Starting fetchPropertySummaryByParcelId for parcelId: ${parcelId}`);

  try {
    // Fetch address data from Layer 13 (Real Estate)
    const addressQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;
    console.log(`[EGISClient] Address query: ${addressQuery}`);
    let addressFeatures = await fetchEGISData(realEstateDataLayerUrl, addressQuery);
    // Filter for highest fiscal year and quarter
    addressFeatures = filterForHighestFiscalYearAndQuarter(addressFeatures);
    
    // Fetch owner data from Layer 7 (Current Owners)
    const ownersQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;
    console.log(`[EGISClient] Owners query: ${ownersQuery}`);
    let ownersFeatures = await fetchEGISData(currentOwnersDataLayerUrl, ownersQuery);
    ownersFeatures = filterForHighestFiscalYearAndQuarter(ownersFeatures);
    
    // Fetch assessed value from Layer 12 (Taxes) - uses bill_year, no quarter
    const taxesQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;
    console.log(`[EGISClient] Taxes query: ${taxesQuery}`);
    let taxesFeatures = await fetchEGISData(taxesDataLayerUrl, taxesQuery);
    taxesFeatures = filterForHighestFiscalYearAndQuarter(taxesFeatures, { yearField: 'bill_year', hasQuarter: false });

    if (addressFeatures.length > 0) {
      const result = {
        parcelId,
        fullAddress: constructFullAddress(addressFeatures[0].attributes),
        owner: ownersFeatures.length > 0 ? toCamelCase(ownersFeatures[0].attributes.owner_name) : "",
        assessedValue: taxesFeatures.length > 0 ? taxesFeatures[0].attributes.total_assessed_value : 0,
      };

      console.log(`[EGISClient] Property summary found for parcelId: ${parcelId}`, result);
      return result;
    }
  } catch (error) {
    console.error(`[EGISClient] Error fetching property summary for parcelId: ${parcelId}:`, error);
  }

  console.log(`[EGISClient] No property found for parcelId: ${parcelId}`);
  return null;
};

/**
 * Checks whether a parcel is a master parcel, a child, or standalone using Layer 15.
 *
 * Layer 15 contains ALL parcels. Each row has both parcel_id and master_parcel_id:
 * - Self-referencing (parcel_id === master_parcel_id) with children → master parcel
 * - Self-referencing with no children → standalone parcel
 * - parcel_id !== master_parcel_id → child parcel
 *
 * @param parcelId The parcel ID to check.
 * @return Object with isMasterParcel flag and masterParcelId (if the parcel is a child).
 */
export const fetchMasterParcelInfoHelper = async (
  parcelId: string
): Promise<{isMasterParcel: boolean, masterParcelId: string | null, childParcelCount: number}> => {
  console.log(`[EGISClient] Starting fetchMasterParcelInfo for parcelId: ${parcelId}`);

  try {
    const nid = normalizeParcelId(parcelId);
    const lookupQuery = `?where=parcel_id='${nid}'&outFields=master_parcel_id,fiscal_year,quarter&returnGeometry=false&f=json`;
    let lookupFeatures = await fetchEGISData(masterParcelChildrenDataLayerUrl, lookupQuery);
    lookupFeatures = filterLayer15Features(lookupFeatures);

    if (lookupFeatures.length === 0) {
      console.log(`[EGISClient] Parcel ${parcelId} not found in Layer 15`);
      return { isMasterParcel: false, masterParcelId: null, childParcelCount: 0 };
    }

    const masterParcelIdFromLayer = normalizeParcelId(lookupFeatures[0].attributes.master_parcel_id);

    if (masterParcelIdFromLayer !== nid) {
      console.log(`[EGISClient] Parcel ${parcelId} is a child of master ${masterParcelIdFromLayer}`);
      return { isMasterParcel: false, masterParcelId: masterParcelIdFromLayer, childParcelCount: 0 };
    }

    const childCheckQuery = `?where=master_parcel_id='${nid}' AND parcel_id<>'${nid}'&outFields=parcel_id,fiscal_year,quarter&returnGeometry=false&f=json`;
    let childCheckFeatures = await fetchEGISData(masterParcelChildrenDataLayerUrl, childCheckQuery);
    childCheckFeatures = filterLayer15Features(childCheckFeatures);

    if (childCheckFeatures.length > 0) {
      console.log(`[EGISClient] Parcel ${parcelId} is a master parcel with ${childCheckFeatures.length} children`);
      return { isMasterParcel: true, masterParcelId: null, childParcelCount: childCheckFeatures.length };
    }

    console.log(`[EGISClient] Parcel ${parcelId} is a standalone parcel (self-referencing, no children)`);
    return { isMasterParcel: false, masterParcelId: null, childParcelCount: 0 };
  } catch (error) {
    console.error(`[EGISClient] Error fetching master parcel info for ${parcelId}:`, error);
    return { isMasterParcel: false, masterParcelId: null, childParcelCount: 0 };
  }
};

/**
 * Fetches all child parcels for a given master parcel ID using Layer 15.
 * Returns summary data (parcel_id, address, owner, assessed value) for each child.
 * Assessed values come from Layer 12 (latest bill_year per parcel).
 * The master parcel's self-referencing row is excluded from results.
 *
 * @param masterParcelId The master parcel ID to find children for.
 * @return Array of child parcel summaries.
 */
export const fetchMasterParcelOverviewHelper = async (
  masterParcelId: string
): Promise<Array<{parcelId: string, address: string, owner: string, assessedValue: number}>> => {
  console.log(`[EGISClient] Starting fetchMasterParcelOverview for masterParcelId: ${masterParcelId}`);

  try {
    const nid = normalizeParcelId(masterParcelId);
    const whereClause = `master_parcel_id='${nid}' AND parcel_id<>'${nid}'`;
    const outFields = "parcel_id,fiscal_year,quarter,address,owner_name";
    const query = `?where=${encodeURIComponent(whereClause)}&outFields=${outFields}&returnGeometry=false&f=json`;

    let features = await fetchEGISData(masterParcelChildrenDataLayerUrl, query);
    features = filterLayer15Features(features);

    console.log(`[EGISClient] Found ${features.length} child parcels for master ${masterParcelId}`);

    const childParcelIds = features.map((feature) => feature.attributes.parcel_id);
    const assessedValueMap = await fetchLatestAssessedValuesFromLayer12(childParcelIds);

    const results = features.map((feature) => {
      const pid = normalizeParcelId(feature.attributes.parcel_id);
      return {
        parcelId: feature.attributes.parcel_id,
        address: feature.attributes.address || "",
        owner: feature.attributes.owner_name ? toCamelCase(feature.attributes.owner_name) : "",
        assessedValue: assessedValueMap.get(pid) || 0,
      };
    });

    results.sort((a, b) => a.parcelId.localeCompare(b.parcelId));

    console.log(`[EGISClient] Returning ${results.length} child parcel summaries for master ${masterParcelId}`);
    return results;
  } catch (error) {
    console.error(`[EGISClient] Error fetching master parcel overview for ${masterParcelId}:`, error);
    return [];
  }
};

/**
 * Helper function to get all property details for a property given a parcelId.
 * This involves getting all fields from propertyAssessmentJoinUrl (layer 0) and adding
 * a historical property value field that contains the results from historicalPropertyDataLayerUrl.
 * Also returns geometry data for map generation.
 *
 * @param parcelId The parcel ID to search for.
 * @param fiscalYearAndQuarter Optional fiscal year and quarter for data filtering.
 * @return A property details object with all current fields plus historical values and geometry.
 */
export const fetchPropertyDetailsByParcelIdHelper = async (
  parcelId: string,
  fiscalYearAndQuarter?: { year: number; quarter: string }
): Promise<PropertyDetailsData & { geometry?: any }> => {
  console.log(`[EGISClient] Starting fetchPropertyDetailsByParcelId for parcelId: ${parcelId}`);

  if (fiscalYearAndQuarter) {
    console.log(`[EGISClient] Using fiscal year: ${fiscalYearAndQuarter.year}, quarter: ${fiscalYearAndQuarter.quarter}`);
  } else {
    console.log("[EGISClient] No fiscal year/quarter specified, using default data");
  }

  // Get geometry from the joined layer (layer 0)
  console.log(`[EGISClient] Fetching geometry for parcelId: ${parcelId} from propertyAssessmentJoinUrl`);
  const geometryQuery = `?where=PID='${parcelId}'&returnGeometry=true&outFields=PID&f=json`;
  console.log(`[EGISClient] Geometry query: ${geometryQuery}`);
  console.log(`[EGISClient] Full geometry URL: ${geomertricDataLayerUrl}/query${geometryQuery}`);
  let geometricDataFeatures: ArcGISFeature[] = [];
  let geometricData: any = null;

  try {
    console.log(`[EGISClient] Using geometry query: ${geometryQuery}`);
    geometricDataFeatures = await fetchEGISData(geomertricDataLayerUrl, geometryQuery);
    if (geometricDataFeatures.length > 0) {
      geometricData = geometricDataFeatures[0].geometry;
      console.log(`[EGISClient] Geometry found for parcelId: ${parcelId}`);
    }
  } catch (error) {
    console.log(`[EGISClient] Geometry query failed: ${geometryQuery}`, error);
  }

  console.log("[EGISClient] Geometry:", geometricData);

  // Get historical property values from layer 1
  console.log(`[EGISClient] Fetching historical property values for parcelId: ${parcelId}`);
  const historicalQuery = `?where=Parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;

  console.log(`[EGISClient] Historical data query: ${historicalQuery}`);
  console.log(`[EGISClient] Full historical data URL: ${valueHistoryDataLayerUrl}/query${historicalQuery}`);

  let valueHistoryFeatures: ArcGISFeature[] = [];
  try {
    console.log(`[EGISClient] Using historical data query: ${historicalQuery}`);
    valueHistoryFeatures = await fetchEGISData(valueHistoryDataLayerUrl, historicalQuery);
    console.log(`[EGISClient] Historical data found: ${valueHistoryFeatures.length} records`);
  } catch (error) {
    console.log(`[EGISClient] Historical data query failed: ${historicalQuery}`, error);
  }

  // Parse historical values
  const historicalValues: { [year: number]: number } = {};

  valueHistoryFeatures.forEach((feature: ArcGISFeature, index: number) => {
    const yearId = feature.attributes.fiscal_year;
    const assessedValue = feature.attributes.assessed_value;
    console.log(`[EGISClient] Historical feature ${index}: Fiscal_Year=${yearId}, Assessed_value=${assessedValue}`);
    
    // Filter based on fiscal year and quarter
    if (yearId && assessedValue !== undefined) {
      if (!fiscalYearAndQuarter) {
        // No filter specified, include all years
        historicalValues[yearId] = assessedValue;
      } else if (fiscalYearAndQuarter.quarter === "1") {
        // Q1: Only show up to the previous fiscal year (exclude current year)
        if (yearId < fiscalYearAndQuarter.year) {
          historicalValues[yearId] = assessedValue;
        } else {
          console.log(`[EGISClient] Filtering out year ${yearId} in Q1 (showing only up to FY${fiscalYearAndQuarter.year - 1})`);
        }
      } else {
        // Q3: Show up to and including the current fiscal year
        if (yearId <= fiscalYearAndQuarter.year) {
          historicalValues[yearId] = assessedValue;
        } else {
          console.log(`[EGISClient] Filtering out future year ${yearId} (selected year: ${fiscalYearAndQuarter.year})`);
        }
      }
    }
  });

  // Get owners from layer 3
  console.log(`[EGISClient] Fetching owners for parcelId: ${parcelId}`);
  let ownersQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;

  // Add fiscal year and quarter filtering if provided
  if (fiscalYearAndQuarter) {
    ownersQuery = `?where=parcel_id='${parcelId}' AND fiscal_year=${fiscalYearAndQuarter.year} AND quarter=${fiscalYearAndQuarter.quarter}&outFields=*&returnGeometry=false&f=json`;
  }

  console.log(`[EGISClient] Owners query: ${ownersQuery}`);
  console.log(`[EGISClient] Full owners URL: ${currentOwnersDataLayerUrl}/query${ownersQuery}`);

  let owners: string[] = ["Owner not available"];
  try {
    let currentOwnersFeatures = await fetchEGISData(currentOwnersDataLayerUrl, ownersQuery);

    // If no fiscal year/quarter specified, filter for highest
    if (!fiscalYearAndQuarter) {
      currentOwnersFeatures = filterForHighestFiscalYearAndQuarter(currentOwnersFeatures);
    }

    if (currentOwnersFeatures.length > 0) {
      owners = currentOwnersFeatures.map((feature: ArcGISFeature) => toCamelCase(feature.attributes.owner_name) || "").filter(Boolean);
    }
  } catch (error) {
    console.log(`[EGISClient] Owners query failed: ${ownersQuery}`, error);
  }

  console.log("[EGISClient] Owners:", owners);

  // Get residential property attributes data from layer 6
  console.log(`[EGISClient] Fetching residential property attributes for parcelId: ${parcelId}`);
  let residentialAttrsQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;

  // Add fiscal year and quarter filtering if provided
  if (fiscalYearAndQuarter) {
    residentialAttrsQuery = `?where=parcel_id='${parcelId}' AND fiscal_year=${fiscalYearAndQuarter.year} AND quarter=${fiscalYearAndQuarter.quarter}&outFields=*&returnGeometry=false&f=json`;
  }

  console.log(`[EGISClient] Residential attributes query: ${residentialAttrsQuery}`);
  console.log(`[EGISClient] Full residential attributes URL: ${residentialPropertyAttributesDataLayerUrl}/query${residentialAttrsQuery}`);

  let residentialPropertyFeatures: ArcGISFeature[] = [];
  try {
    residentialPropertyFeatures = await fetchEGISData(residentialPropertyAttributesDataLayerUrl, residentialAttrsQuery);
    console.log(`[EGISClient] Residential attributes data found: ${residentialPropertyFeatures.length} records`);

    // If no fiscal year/quarter specified, filter for highest
    if (!fiscalYearAndQuarter) {
      residentialPropertyFeatures = filterForHighestFiscalYearAndQuarter(residentialPropertyFeatures);
      console.log(`[EGISClient] After filtering, residential attributes data: ${residentialPropertyFeatures.length} records`);
    }
  } catch (error) {
    console.log(`[EGISClient] Residential attributes query failed: ${residentialAttrsQuery}`, error);
  }

  // Check if we have multiple residential features with different attributes
  const hasMultipleBuildings = residentialPropertyFeatures.length > 1 &&
    residentialPropertyFeatures.some((feature, i) => {
      if (i === 0) return false;
      const prev = residentialPropertyFeatures[i - 1].attributes;
      const curr = feature.attributes;
      const differences = [];

      // Compare all relevant attributes and track differences
      if (prev.composite_land_use !== curr.composite_land_use) differences.push("land_use");
      if (prev.gross_area !== curr.gross_area) differences.push("gross_area");
      if (prev.building_style !== curr.building_style) differences.push("style");
      if (prev.story_height !== curr.story_height) differences.push("story_height");
      if (prev.floor !== curr.floor) differences.push("floor");
      if (prev.penthouse_unit !== curr.penthouse_unit) differences.push("penthouse");
      if (prev.orientation !== curr.orientation) differences.push("orientation");
      if (prev.bedrooms !== curr.bedrooms) differences.push("bedrooms");
      if (prev.full_bath !== curr.full_bath) differences.push("full_bath");
      if (prev.half_bath !== curr.half_bath) differences.push("half_bath");
      if (prev.bath_style_1 !== curr.bath_style_1) differences.push("bath_style_1");
      if (prev.bath_style_2 !== curr.bath_style_2) differences.push("bath_style_2");
      if (prev.bath_style_3 !== curr.bath_style_3) differences.push("bath_style_3");
      if (prev.kitchens !== curr.kitchens) differences.push("kitchens");
      if (prev.kitchen_type !== curr.kitchen_type) differences.push("kitchen_type");
      if (prev.kitchen_style_1 !== curr.kitchen_style_1) differences.push("kitchen_style_1");
      if (prev.kitchen_style_2 !== curr.kitchen_style_2) differences.push("kitchen_style_2");
      if (prev.kitchen_style_3 !== curr.kitchen_style_3) differences.push("kitchen_style_3");
      if (prev.year_built !== curr.year_built) differences.push("year_built");
      if (prev.exterior_finish !== curr.exterior_finish) differences.push("exterior_finish");
      if (prev.exterior_condition !== curr.exterior_condition) differences.push("exterior_condition");
      if (prev.roof_cover !== curr.roof_cover) differences.push("roof_cover");
      if (prev.roof_structure !== curr.roof_structure) differences.push("roof_structure");
      if (prev.foundation !== curr.foundation) differences.push("foundation");
      if (prev.num_of_parking_spots !== curr.num_of_parking_spots) differences.push("parking");
      if (prev.heat_type !== curr.heat_type) differences.push("heat");
      if (prev.ac_type !== curr.ac_type) differences.push("ac");
      if (prev.fireplaces !== curr.fireplaces) differences.push("fireplaces");

      // Log comparison details
      if (differences.length > 0) {
        console.log(`[EGISClient] Found differences between features ${i-1} and ${i}:`, {
          differences,
          feature1: {
            id: residentialPropertyFeatures[i-1].attributes.OBJECTID,
            landUse: prev.composite_land_use,
            grossArea: prev.gross_area,
            style: prev.building_style,
            bedrooms: prev.bedrooms,
            baths: `${prev.full_bath}/${prev.half_bath}`,
            kitchens: prev.kitchens,
          },
          feature2: {
            id: curr.OBJECTID,
            landUse: curr.composite_land_use,
            grossArea: curr.gross_area,
            style: curr.building_style,
            bedrooms: curr.bedrooms,
            baths: `${curr.full_bath}/${curr.half_bath}`,
            kitchens: curr.kitchens,
          },
        });
      }

      return differences.length > 0;
    });
  console.log("[EGISClient] Multiple buildings check:", {
    hasMultipleBuildings,
    count: residentialPropertyFeatures.length,
    features: residentialPropertyFeatures.map((f) => f.attributes.OBJECTID),
  });

  // Get the primary residential attributes (first building or only building)
  const primaryResidentialAttrs = residentialPropertyFeatures[0]?.attributes || {};

  // Prepare building attributes if we have multiple residential features
  const buildingAttrs = hasMultipleBuildings ?
    residentialPropertyFeatures.map((feature: ArcGISFeature, index: number) => ({
      buildingNumber: index + 1,
      landUse: parseAfterDash(feature.attributes.composite_land_use),
      grossArea: feature.attributes.gross_area,
      livingArea: feature.attributes.living_area,
      style: toProperCase(parseAfterDash(feature.attributes.building_style)),
      storyHeight: toProperCase(feature.attributes.story_height),
      floor: toProperCase(feature.attributes.floor),
      penthouseUnit: toProperCase(feature.attributes.penthouse_unit),
      orientation: toProperCase(feature.attributes.orientation),
      bedroomNumber: feature.attributes.bedrooms,
      fullBathrooms: feature.attributes.full_bath,
      halfBathrooms: feature.attributes.half_bath,
      otherFixtures: feature.attributes.other_fixtures,
      bathStyle1: toProperCase(parseAfterDash(feature.attributes.bath_style_1)),
      bathStyle2: toProperCase(parseAfterDash(feature.attributes.bath_style_2)),
      bathStyle3: toProperCase(parseAfterDash(feature.attributes.bath_style_3)),
      numberOfKitchens: feature.attributes.kitchens,
      kitchenType: toProperCase(parseAfterDash(feature.attributes.kitchen_type)),
      kitchenStyle1: toProperCase(parseAfterDash(feature.attributes.kitchen_style_1)),
      kitchenStyle2: toProperCase(parseAfterDash(feature.attributes.kitchen_style_2)),
      kitchenStyle3: toProperCase(parseAfterDash(feature.attributes.kitchen_style_3)),
      yearBuilt: feature.attributes.year_built,
      exteriorFinish: toProperCase(parseAfterDash(feature.attributes.exterior_finish)),
      exteriorCondition: toProperCase(parseAfterDash(feature.attributes.exterior_condition)),
      interiorCondition: toProperCase(parseAfterDash(feature.attributes.interior_condition)),
      interiorFinish: toProperCase(parseAfterDash(feature.attributes.interior_finish)),
      view: toProperCase(parseAfterDash(feature.attributes.view_)),
      grade: toProperCase(parseAfterDash(feature.attributes.grade)),
      roofCover: toProperCase(parseAfterDash(feature.attributes.roof_cover)),
      roofStructure: toProperCase(parseAfterDash(feature.attributes.roof_structure)),
      foundation: toProperCase(parseAfterDash(feature.attributes.foundation)),
      parkingSpots: feature.attributes.num_of_parking_spots,
      heatType: toProperCase(parseAfterDash(feature.attributes.heat_type)),
      acType: toProperCase(parseAfterDash(feature.attributes.ac_type)),
      fireplaces: feature.attributes.fireplaces,
    })) :
    undefined;

  console.log("[EGISClient] Residential attributes:", {
    hasMultipleBuildings,
    count: residentialPropertyFeatures.length,
    primaryAttributes: primaryResidentialAttrs,
    buildingAttributes: buildingAttrs,
  });

  // Get condo attributes data from layer 9
  console.log(`[EGISClient] Fetching condo attributes for parcelId: ${parcelId}`);
  let condoAttrsQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;

  // Add fiscal year and quarter filtering if provided
  if (fiscalYearAndQuarter) {
    condoAttrsQuery = `?where=parcel_id='${parcelId}' AND fiscal_year=${fiscalYearAndQuarter.year} AND quarter=${fiscalYearAndQuarter.quarter}&outFields=*&returnGeometry=false&f=json`;
  }

  console.log(`[EGISClient] Condo attributes query: ${condoAttrsQuery}`);
  console.log(`[EGISClient] Full condo attributes URL: ${condoAttributesDataLayerUrl}/query${condoAttrsQuery}`);

  let condoAttributesFeatures: ArcGISFeature[] = [];
  try {
    condoAttributesFeatures = await fetchEGISData(condoAttributesDataLayerUrl, condoAttrsQuery);
    console.log(`[EGISClient] Condo attributes data found: ${condoAttributesFeatures.length} records`);

    // If no fiscal year/quarter specified, filter for highest
    if (!fiscalYearAndQuarter) {
      condoAttributesFeatures = filterForHighestFiscalYearAndQuarter(condoAttributesFeatures);
      console.log(`[EGISClient] After filtering, condo attributes data: ${condoAttributesFeatures.length} records`);
    }
  } catch (error) {
    console.log(`[EGISClient] Condo attributes query failed: ${condoAttrsQuery}`, error);
  }

  const condoAttrs = condoAttributesFeatures[0]?.attributes || {};
  console.log("[EGISClient] Condo attributes:", condoAttrs);

  // Get outbuildings data from layer 10
  console.log(`[EGISClient] Fetching outbuildings for parcelId: ${parcelId}`);
  let outbuildingsQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;

  // Add fiscal year and quarter filtering if provided
  if (fiscalYearAndQuarter) {
    outbuildingsQuery = `?where=parcel_id='${parcelId}' AND fiscal_year=${fiscalYearAndQuarter.year} AND quarter=${fiscalYearAndQuarter.quarter}&outFields=*&returnGeometry=false&f=json`;
  }

  console.log(`[EGISClient] Outbuildings query: ${outbuildingsQuery}`);
  console.log(`[EGISClient] Full outbuildings URL: ${outbuildingsDataLayerUrl}/query${outbuildingsQuery}`);

  let outbuildingsFeatures: ArcGISFeature[] = [];
  try {
    outbuildingsFeatures = await fetchEGISData(outbuildingsDataLayerUrl, outbuildingsQuery);
    console.log(`[EGISClient] Outbuildings data found: ${outbuildingsFeatures.length} records`);

    // If no fiscal year/quarter specified, filter for highest
    if (!fiscalYearAndQuarter) {
      outbuildingsFeatures = filterForHighestFiscalYearAndQuarter(outbuildingsFeatures);
      console.log(`[EGISClient] After filtering, outbuildings data: ${outbuildingsFeatures.length} records`);
    }
  } catch (error) {
    console.log(`[EGISClient] Outbuildings query failed: ${outbuildingsQuery}`, error);
  }

  // Process outbuildings data
  const outbuildingAttrs = outbuildingsFeatures.map((feature) => ({
    type: toProperCase(parseAfterDash(feature.attributes.code)),
    size: feature.attributes.tot_units,
    quality: toProperCase(parseAfterDash(feature.attributes.quality)),
    condition: toProperCase(parseAfterDash(feature.attributes.condition)),
  }));

  // Get sales data from layer 11 (note: this layer does not have fiscal year/quarter fields)
  console.log(`[EGISClient] Fetching sales data for parcelId: ${parcelId}`);
  const salesDataQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;

  console.log(`[EGISClient] Sales data query: ${salesDataQuery}`);
  console.log(`[EGISClient] Full sales data URL: ${salesDataLayerUrl}/query${salesDataQuery}`);

  let salesDataFeatures: ArcGISFeature[] = [];
  try {
    // Layer 11 may not support pagination, so fetch directly
    const response = await egisFetch(`${salesDataLayerUrl}/query${salesDataQuery}`);
    if (response.ok) {
      const data = await response.json() as EGISQueryResponse;
      salesDataFeatures = data.features || [];
      console.log(`[EGISClient] Sales data found: ${salesDataFeatures.length} records`);
      console.log(`[EGISClient] Sales data response:`, JSON.stringify(data));
    } else {
      console.log(`[EGISClient] Sales data query returned error status: ${response.status}`);
    }
  } catch (error) {
    console.log(`[EGISClient] Sales data query failed: ${salesDataQuery}`, error);
  }

  // Extract sales data from the first feature (should only be one per parcel)
  const salesData = salesDataFeatures[0]?.attributes || {};
  console.log("[EGISClient] Sales data:", salesData);

  // Get tax data from appropriate layer based on quarter
  // Q1 (July-Dec): Use Layer 14 (Preliminary Taxes) with estimated values
  // Q3 (Jan-Jun): Use Layer 12 (Taxes) with actual tax bill data
  console.log(`[EGISClient] Fetching tax data for parcelId: ${parcelId}`);
  let taxesQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;
  let taxLayerUrl = taxesDataLayerUrl; // Default to Layer 12
  let useLayer14 = false;

  // Add bill year filtering if provided and determine which layer to use
  if (fiscalYearAndQuarter) {
    taxesQuery = `?where=parcel_id='${parcelId}' AND bill_year=${fiscalYearAndQuarter.year}&outFields=*&returnGeometry=false&f=json`;
    
    // Use Layer 14 for Q1 (quarter "1")
    if (fiscalYearAndQuarter.quarter === "1") {
      taxLayerUrl = preliminaryTaxesDataLayerUrl;
      useLayer14 = true;
      console.log(`[EGISClient] Using Layer 14 (Preliminary Taxes) for Q1 of FY${fiscalYearAndQuarter.year}`);
    } else {
      console.log(`[EGISClient] Using Layer 12 (Taxes) for Q3 of FY${fiscalYearAndQuarter.year}`);
    }
  }

  console.log(`[EGISClient] Taxes query: ${taxesQuery}`);
  console.log(`[EGISClient] Full taxes URL: ${taxLayerUrl}/query${taxesQuery}`);

  let taxesFeatures: ArcGISFeature[] = [];
  try {
    taxesFeatures = await fetchEGISData(taxLayerUrl, taxesQuery);
    console.log(`[EGISClient] Taxes data found: ${taxesFeatures.length} records`);

    // If no fiscal year specified, get the most recent bill year
    if (!fiscalYearAndQuarter) {
      taxesFeatures = filterForHighestFiscalYearAndQuarter(taxesFeatures, { yearField: 'bill_year', hasQuarter: false });
      console.log(`[EGISClient] After filtering, taxes data: ${taxesFeatures.length} records`);
    }
  } catch (error) {
    console.log(`[EGISClient] Taxes query failed: ${taxesQuery}`, error);
  }

  const taxesData = taxesFeatures[0]?.attributes || {};
  console.log("[EGISClient] Taxes data:", taxesData);

  // For Q1, fetch the previous year's Q3 total assessed value from Layer 12
  let previousYearAssessedValue = 0;
  if (useLayer14 && fiscalYearAndQuarter) {
    console.log(`[EGISClient] Fetching previous year (FY${fiscalYearAndQuarter.year - 1}) Q3 assessed value for Q1`);
    const previousYearQuery = `?where=parcel_id='${parcelId}' AND bill_year=${fiscalYearAndQuarter.year - 1}&outFields=*&returnGeometry=false&f=json`;
    try {
      const previousYearFeatures = await fetchEGISData(taxesDataLayerUrl, previousYearQuery);
      if (previousYearFeatures.length > 0) {
        previousYearAssessedValue = previousYearFeatures[0].attributes.total_assessed_value || 0;
        console.log(`[EGISClient] Found previous year assessed value: ${previousYearAssessedValue}`);
      } else {
        console.log(`[EGISClient] No previous year assessed value found, will use 0`);
      }
    } catch (error) {
      console.log(`[EGISClient] Error fetching previous year assessed value:`, error);
    }
  }

  // Get real estate data from Layer 13 (Real Estate)
  console.log(`[EGISClient] Fetching real estate data for parcelId: ${parcelId}`);
  let realEstateQuery = `?where=parcel_id='${parcelId}'&outFields=*&returnGeometry=false&f=json`;

  // Add fiscal year and quarter filtering if provided
  if (fiscalYearAndQuarter) {
    realEstateQuery = `?where=parcel_id='${parcelId}' AND fiscal_year=${fiscalYearAndQuarter.year} AND quarter=${fiscalYearAndQuarter.quarter}&outFields=*&returnGeometry=false&f=json`;
  }

  console.log(`[EGISClient] Real estate query: ${realEstateQuery}`);
  console.log(`[EGISClient] Full real estate URL: ${realEstateDataLayerUrl}/query${realEstateQuery}`);

  let realEstateFeatures: ArcGISFeature[] = [];
  try {
    realEstateFeatures = await fetchEGISData(realEstateDataLayerUrl, realEstateQuery);
    console.log(`[EGISClient] Real estate data found: ${realEstateFeatures.length} records`);

    // If no fiscal year specified, filter for highest fiscal year and quarter
    if (!fiscalYearAndQuarter) {
      realEstateFeatures = filterForHighestFiscalYearAndQuarter(realEstateFeatures);
      console.log(`[EGISClient] After filtering, real estate data: ${realEstateFeatures.length} records`);
    }
  } catch (error) {
    console.log(`[EGISClient] Real estate query failed: ${realEstateQuery}`, error);
    // Layer 13 is the property identity for this page. Optional layers may be
    // missing, but a failed address fetch must not become a fake $0 parcel.
    throw error;
  }

  const realEstateData = realEstateFeatures[0]?.attributes || {};
  console.log("[EGISClient] Real estate data:", realEstateData);

  // Address data is already in realEstateData from Layer 13
  // Layer 13 contains: parcel_id,fiscal_year,quarter,street_number,street_number_suffix,street_name,
  // apt_unit,city,location_zip_code,land_use,residential_exemption_flag,
  // property_type,property_class_description,property_code_description,living_area,gross_area,
  // owner,owner_mail_addressee,owner_mail_street_address,owner_mail_city_and_state,owner_mail_zip_code
  const addressData = realEstateData;
  console.log("[EGISClient] Address data from Layer 13:", addressData);

  // Query Layer 15 for master/child relationship (sole source for masterParcelId on details)
  const masterParcelInfo = await fetchMasterParcelInfoHelper(parcelId);

  // Check if this unit belongs to an apartment complex (has non-empty complex field)
  const isPartOfComplex = !!condoAttrs?.complex?.trim();
  const masterParcelId = masterParcelInfo.masterParcelId ?? undefined;

  // Log property structure and layout decision
  const layout = residentialPropertyFeatures.length > 1 ? "multiple_buildings" :
    isPartOfComplex ? "condo_unit_split" :
      "standard";
  console.log("[EGISClient] Property layout:", {
    layout,
    buildings: residentialPropertyFeatures.length,
    complex: {
      field: condoAttrs?.complex || "",
      id: masterParcelId,
    },
  });

  const condoMainAttributes = isPartOfComplex ? {
    masterParcelId,
    grade: condoAttrs.grade,
    exteriorCondition: toProperCase(parseAfterDash(condoAttrs.exterior_condition)),
    exteriorFinish: toProperCase(parseAfterDash(condoAttrs.exterior_finish)),
    foundation: toProperCase(parseAfterDash(condoAttrs.foundation)),
    roofCover: toProperCase(parseAfterDash(condoAttrs.roof_cover)),
    roofStructure: toProperCase(parseAfterDash(condoAttrs.roof_structure)),
  } : {};


  // Compose the final object
  console.log("[EGISClient] Constructing PropertyDetails with:", {
    layout,
    hasMultipleBuildings,
    buildingAttrsCount: buildingAttrs?.length,
    isPartOfComplex,
  });

  console.log("[EGISClient] Final data structure:", {
    layout,
    hasMultipleBuildings,
    isPartOfComplex,
    buildingCount: buildingAttrs?.length,
    outbuildingCount: outbuildingAttrs?.length,
    residentialFeatures: residentialPropertyFeatures.map((f) => ({
      id: f.attributes.OBJECTID,
      landUse: f.attributes.composite_land_use,
      grossArea: f.attributes.gross_area,
      style: f.attributes.building_style,
      bedrooms: f.attributes.bedrooms,
      baths: `${f.attributes.full_bath}/${f.attributes.half_bath}`,
      kitchens: f.attributes.kitchens,
    })),
    condoData: condoAttrs ? {
      complex: condoAttrs.complex,
      masterParcelId,
    } : undefined,
  });

  const propertyDetails = new PropertyDetails({
    hasComplexCondoData: layout === "condo_unit_split",
    buildingAttributes: hasMultipleBuildings ? buildingAttrs : undefined,
    outbuildingAttributes: outbuildingAttrs,
    ...condoMainAttributes,
    masterParcelId: masterParcelId ?? undefined,
    // Overview fields
    fullAddress: constructFullAddress(addressData),
    owners: owners,
    imageSrc: "", // Not applicable for EGIS data
    // Primary owner info from Layer 13
    primaryOwnerInfo: {
      owner: realEstateData.owner ? toCamelCase(realEstateData.owner) : undefined,
      mailAddressee: realEstateData.owner_mail_addressee ? toCamelCase(realEstateData.owner_mail_addressee) : undefined,
      mailStreetAddress: realEstateData.owner_mail_street_address ? toProperCase(realEstateData.owner_mail_street_address) : undefined,
      mailCityAndState: realEstateData.owner_mail_city_and_state ? (() => {
        const parts = toProperCase(realEstateData.owner_mail_city_and_state).split(" ");
        if (parts.length > 1) {
          parts[parts.length - 1] = parts[parts.length - 1].toUpperCase();
        }
        return parts.join(" ");
      })() : undefined,
      mailZipCode: realEstateData.owner_mail_zip_code || undefined,
    },
    assessedValue: useLayer14 ? previousYearAssessedValue : (taxesData.total_assessed_value || 0), // Q1: use previous year's value, Q3: use current value
    propertyTypeCode: addressData.property_type || addressData.property_code_description || "Not available",
    propertyTypeDescription: addressData.property_class_description || "Not available",
    landUseCode: addressData.land_use || realEstateData.land_use || undefined,
    parcelId: parcelId,
    propertyNetTax: useLayer14 ? (taxesData.preliminary_tax || 0) : (taxesData.net_tax || 0), // Layer 14: preliminary_tax, Layer 12: net_tax
    personalExemptionFlag: taxesData.personal_exemption_flag || false, // Available in both layers
    residentialExemptionFlag: taxesData.residential_exemption_flag || false, // Available in both layers
    childParcelCount: masterParcelInfo.childParcelCount,
    totalBilledAmount: useLayer14 ? (taxesData.preliminary_tax || 0) : (taxesData.total_billed_amt || 0), // Layer 14: preliminary_tax, Layer 12: total_billed_amt
    // Property Value fields
    historicPropertyValues: historicalValues,
    // Property Attributes fields
    landUse: prioritizeValue(parseAfterDash(primaryResidentialAttrs.composite_land_use), parseAfterDash(condoAttrs.composite_land_use)) || parseAfterDash(realEstateData.land_use) || "Not available",
    grossArea: realEstateData.gross_area || undefined, // From Layer 13
    livingArea: realEstateData.living_area || undefined, // From Layer 13
    landArea: realEstateData.land_area || undefined, // From Layer 13
    style: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.building_style)), toProperCase(parseAfterDash(condoAttrs.building_style))) || "Not available",
    storyHeight: prioritizeValue(toProperCase(primaryResidentialAttrs.story_height), toProperCase(condoAttrs.story_height)) || "Not available",
    floor: prioritizeValue(toProperCase(primaryResidentialAttrs.floor), toProperCase(condoAttrs.floor)) || undefined,
    penthouseUnit: prioritizeValue(toProperCase(primaryResidentialAttrs.penthouse_unit), toProperCase(condoAttrs.penthouse_unit)) || undefined,
    orientation: prioritizeValue(toProperCase(primaryResidentialAttrs.orientation), toProperCase(condoAttrs.orientation)) || undefined,
    bedroomNumber: prioritizeValue(primaryResidentialAttrs.bedrooms, condoAttrs.bedrooms) || undefined,
    bedroomType: condoAttrs.bedroom_type ? toProperCase(parseAfterDash(condoAttrs.bedroom_type)) : undefined, // Condo only
    rooms: condoAttrs.rooms || undefined, // Condo only - total room count
    fullBathrooms: prioritizeValue(primaryResidentialAttrs.full_bath, condoAttrs.full_bath) || undefined,
    halfBathrooms: prioritizeValue(primaryResidentialAttrs.half_bath, condoAttrs.half_bath) || undefined,
    otherFixtures: prioritizeValue(primaryResidentialAttrs.other_fixtures, condoAttrs.other_fixtures) || undefined,
    bathStyle1: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.bath_style_1)), toProperCase(parseAfterDash(condoAttrs.bath_style_1))) || undefined,
    bathStyle2: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.bath_style_2)), toProperCase(parseAfterDash(condoAttrs.bath_style_2))) || undefined,
    bathStyle3: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.bath_style_3)), toProperCase(parseAfterDash(condoAttrs.bath_style_3))) || undefined,
    numberOfKitchens: prioritizeValue(primaryResidentialAttrs.kitchens, condoAttrs.kitchens) || undefined,
    kitchenType: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.kitchen_type)), toProperCase(parseAfterDash(condoAttrs.kitchen_type))) || undefined,
    kitchenStyle1: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.kitchen_style_1)), toProperCase(parseAfterDash(condoAttrs.kitchen_style_1))) || undefined,
    kitchenStyle2: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.kitchen_style_2)), toProperCase(parseAfterDash(condoAttrs.kitchen_style_2))) || undefined,
    kitchenStyle3: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.kitchen_style_3)), toProperCase(parseAfterDash(condoAttrs.kitchen_style_3))) || undefined,
    yearBuilt: prioritizeValue(primaryResidentialAttrs.year_built, condoAttrs.year_built) || undefined,
    exteriorFinish: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.exterior_finish)), toProperCase(parseAfterDash(condoAttrs.exterior_finish))) || undefined,
    exteriorCondition: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.exterior_condition)), toProperCase(parseAfterDash(condoAttrs.exterior_condition))) || undefined,
    roofCover: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.roof_cover)), toProperCase(parseAfterDash(condoAttrs.roof_cover))) || undefined,
    roofStructure: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.roof_structure)), toProperCase(parseAfterDash(condoAttrs.roof_structure))) || undefined,
    foundation: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.foundation)), toProperCase(parseAfterDash(condoAttrs.foundation))) || "Not available",
    parkingSpots: prioritizeValue(primaryResidentialAttrs.num_of_parking_spots, condoAttrs.num_of_parking_spots) || undefined,
    heatType: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.heat_type)), toProperCase(parseAfterDash(condoAttrs.heat_type))) || undefined,
    acType: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.ac_type)), toProperCase(parseAfterDash(condoAttrs.ac_type))) || undefined,
    fireplaces: prioritizeValue(primaryResidentialAttrs.fireplaces, condoAttrs.fireplaces) || undefined,
    interiorCondition: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.interior_condition)), toProperCase(parseAfterDash(condoAttrs.interior_condition))) || undefined,
    interiorFinish: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.interior_finish)), toProperCase(parseAfterDash(condoAttrs.interior_finish))) || undefined,
    view: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.view_)), toProperCase(parseAfterDash(condoAttrs.view_))) || undefined,
    grade: prioritizeValue(toProperCase(parseAfterDash(primaryResidentialAttrs.grade)), toProperCase(parseAfterDash(condoAttrs.grade))) || undefined,
    cornerUnit: condoAttrs.corner_unit ? toProperCase(condoAttrs.corner_unit) : undefined, // Condo only
    parkingOwnership: condoAttrs.parking_ownership ? toProperCase(parseAfterDash(condoAttrs.parking_ownership)) : undefined, // Condo only
    parkingType: condoAttrs.parking_type ? toProperCase(parseAfterDash(condoAttrs.parking_type)) : undefined, // Condo only
    tandemParking: condoAttrs.tandem_parking ? toProperCase(condoAttrs.tandem_parking) : undefined, // Condo only
    salePrice: (() => {
      const price = salesData.latest_sales_price;
      const formattedPrice = price ? Number(price).toLocaleString() : undefined;
      console.log(`[EGISClient] Sale price: raw=${price}, formatted=${formattedPrice}`);
      return formattedPrice;
    })(),
    saleDate: (() => {
      const date = salesData.latest_sales_date;
      if (!date) {
        console.log(`[EGISClient] Sale date: raw=${date}, formatted=undefined`);
        return undefined;
      }
      // Convert YYYY-MM-DD to readable format
      // Parse manually to avoid timezone issues
      const [year, month, day] = date.split('-').map(Number);
      const dateObj = new Date(year, month - 1, day);
      const formattedDate = dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      console.log(`[EGISClient] Sale date: raw=${date}, formatted=${formattedDate}`);
      return formattedDate;
    })(),
    registryBookAndPage: (() => {
      const registry = salesData.latest_bkgpcert || undefined;
      console.log(`[EGISClient] Registry book: ${registry}`);
      return registry;
    })(),
    // Property Taxes fields - handle different field names between Layer 12 and Layer 14
    billNumber: useLayer14 ? undefined : taxesData.bill_number, // Not available in Layer 14
    billYear: taxesData.bill_year || undefined,
    totalAssessedValue: useLayer14 ? previousYearAssessedValue : (taxesData.total_assessed_value || 0), // Q1: use previous year's value, Q3: use current value
    propertyGrossTax: useLayer14 ? (taxesData.re_tax || 0) : (taxesData.gross_re_tax || 0), // Layer 14: re_tax (Estimated Tax), Layer 12: gross_re_tax
    residentialExemptionAmount: useLayer14 ? 0 : (taxesData.resex_amt || 0), // Not available in Layer 14
    residentialExemptionValue: useLayer14 ? 0 : (taxesData.resex_value || 0), // Not available in Layer 14
    personalExemptionAmount: useLayer14 ? 0 : (taxesData.persexempt_total || 0), // Not available in Layer 14
    personalExemptionType1: useLayer14 ? undefined : (taxesData.personal_ex_type_1 ? toProperCase(parseAfterDash(taxesData.personal_ex_type_1)) : undefined), // Not available in Layer 14
    personalExemptionAmount1: useLayer14 ? 0 : (taxesData.personal_ex_amt_1 || 0), // Not available in Layer 14
    personalExemptionType2: useLayer14 ? undefined : (taxesData.personal_ex_type_2 ? toProperCase(parseAfterDash(taxesData.personal_ex_type_2)) : undefined), // Not available in Layer 14
    personalExemptionAmount2: useLayer14 ? 0 : (taxesData.personal_ex_amt_2 || 0), // Not available in Layer 14
    communityPreservationAmount: taxesData.cpa_tax || 0, // Available in both layers
    netRealEstateTax: useLayer14 ? (taxesData.re_tax || 0) : (taxesData.net_re_tax || 0), // Layer 14: re_tax, Layer 12: net_re_tax
    estimatedTotalFirstHalf: useLayer14 ? (taxesData.re_tax || 0) : (taxesData.net_re_tax || 0), // Layer 14: re_tax (Estimated Tax), Layer 12: use net_re_tax for backward compatibility
    // New optional fields from EGIS (can be null)
    // street_betterment and _38d_fine are only available in Layer 12 (Q3)
    streetBetterment: useLayer14 ? undefined : taxesData.street_betterment,
    fine38d: useLayer14 ? undefined : taxesData._38d_fine,
    // BID fields available in both layers but with different field names
    // Layer 12: bid_downtown, bid_greenway, bid_new_market
    // Layer 14: downtown_bid_amt, greenway_bid_amt, new_market_bid_amt
    bidDowntown: useLayer14 ? taxesData.downtown_bid_amt : taxesData.bid_downtown,
    bidGreenway: useLayer14 ? taxesData.greenway_bid_amt : taxesData.bid_greenway,
    bidNewMarket: useLayer14 ? taxesData.new_market_bid_amt : taxesData.bid_new_market,
  });

  console.log(`[EGISClient] Property details completed for parcelId: ${parcelId}. Historical values count: ${Object.keys(historicalValues).length}`);

  // Return property details, geometry, and master parcel status
  return {
    ...propertyDetails,
    geometry: geometricData,
  };
};

/**
 * Helper function to generate static map image for a property using existing geometry data.
 * This avoids making an additional API call since we already have the geometry from the property details call.
 *
 * @param parcelId The parcel ID for logging purposes.
 * @param geometry The geometry data from the property details call.
 * @return A Buffer containing the PNG image data, or null if geometry is not available.
 */
export const generatePropertyStaticMapImageFromGeometryHelper = async (parcelId: string, geometry: any): Promise<Buffer | null> => {
  console.log(`[EGISClient] Starting generatePropertyStaticMapImageFromGeometry for parcelId: ${parcelId}`);

  try {
    if (!geometry || !geometry.rings) {
      console.log(`[EGISClient] No valid geometry provided for parcelId: ${parcelId} - will use placeholder image`);
      return null;
    }

    console.log("[EGISClient] Geometry spatial reference:", geometry.spatialReference);
    console.log("[EGISClient] Geometry rings count:", geometry.rings.length);

    // Calculate bounding box from the geometry rings
    let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;

    geometry.rings.forEach((ring: number[][], ringIndex: number) => {
      console.log(`[EGISClient] Processing ring ${ringIndex} with ${ring.length} points`);
      ring.forEach(([x, y], pointIndex: number) => {
        if (pointIndex < 5) { // Log first 5 points for debugging
          console.log(`[EGISClient] Point ${pointIndex}: (${x}, ${y})`);
        }
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      });
    });

    // Validate bounding box values
    if (!isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) {
      throw new Error(`Invalid bounding box calculated: minX=${minX}, minY=${minY}, maxX=${maxX}, maxY=${maxY}`);
    }

    // Add padding to the bounding box (40% on each side for 2x zoom out)
    const paddingX = Math.max((maxX - minX) * 0.4, 100); // Minimum 100 units padding
    const paddingY = Math.max((maxY - minY) * 0.4, 100);

    const bbox = [
      minX - paddingX,
      minY - paddingY,
      maxX + paddingX,
      maxY + paddingY,
    ];

    console.log(`[EGISClient] Calculated bounding box: [${bbox.join(", ")}]`);

    // Try different export configurations
    const exportConfigs = [
      {
        bboxSR: "2249",
        imageSR: "2249",
        size: "512,512",
        layers: "0",
        description: "MA State Plane, layers=0, 512x512",
      },
      {
        bboxSR: "2249",
        imageSR: "2249",
        size: "512,512",
        layers: "show:0",
        description: "MA State Plane, layers=show:0, 512x512",
      },
      {
        bboxSR: "2249",
        imageSR: "2249",
        size: "512,512",
        layers: "0",
        format: "jpg",
        description: "MA State Plane, JPG format, 512x512",
      },
      {
        bboxSR: "2249",
        imageSR: "2249",
        size: "512,512",
        layers: "0",
        format: "png",
        transparent: "true",
        description: "MA State Plane, transparent PNG, 512x512",
      },
    ];

    for (const config of exportConfigs) {
      try {
        console.log(`[EGISClient] Trying export config: ${config.description}`);

        const exportUrl = `${geomertricDataLayerUrl.replace("/0", "")}/export`;
        const exportParams = new URLSearchParams({
          bbox: bbox.join(","),
          bboxSR: config.bboxSR,
          imageSR: config.imageSR,
          size: config.size,
          layers: config.layers,
          format: config.format || "png",
          transparent: config.transparent || "false",
          f: "image",
        });

        const fullExportUrl = `${exportUrl}?${exportParams.toString()}`;
        console.log(`[EGISClient] Requesting static map image from: ${fullExportUrl}`);

        const response = await egisFetch(fullExportUrl);

        if (response.ok) {
          // Get the image data as ArrayBuffer and convert to Buffer
          const imageArrayBuffer = await response.arrayBuffer();
          const imageBuffer = Buffer.from(imageArrayBuffer);

          console.log(`[EGISClient] Successfully generated static map image for parcelId: ${parcelId}, size: ${imageBuffer.length} bytes using config: ${config.description}`);
          return imageBuffer;
        } else {
          // Try to get the error details from the response
          let errorDetails = "";
          try {
            const errorText = await response.text();
            errorDetails = ` - ${errorText}`;
          } catch (e) {
            errorDetails = " - Could not read error details";
          }
          console.log(`[EGISClient] Export failed with config ${config.description}: ${response.status} ${response.statusText}${errorDetails}`);
        }
      } catch (configError) {
        console.log(`[EGISClient] Export error with config ${config.description}:`, configError);
      }
    }

    // If all configs fail, throw an error
    throw new Error(`Failed to generate static map image with all coordinate system configurations for parcelId: ${parcelId}`);
  } catch (error) {
    console.error(`[EGISClient] Error generating static map image for parcelId: ${parcelId}:`, error);
    throw error;
  }
};

/**
 * Helper function to generate static map image for a property given a parcelId.
 * Uses propertyAssessmentJoinUrl (layer 0) with query at:
 * https://gisportal.boston.gov/arcgis/rest/services/Assessing/Assessing_Online_data/MapServer/0/query
    ?where=PID='{parcelId}'
    &returnGeometry=true
    &outFields=PID
    &f=json
 * to get the bounding box and spatial reference of the property.
 * The uses the export query to get the static map image:
 * https://gisportal.boston.gov/arcgis/rest/services/Assessing/Assessing_Online_data/MapServer/export
    ?bbox=736200,2905200,736500,2905400
    &bboxSR=2249
    &imageSR=3857
    &size=800,600
    &layers=show:0
    &format=png
    &transparent=false
    &f=image
 * to get the static map image in binary png format.
 *
 * @param parcelId The parcel ID to search for.
 * @return A Buffer containing the PNG image data.
 */
export const fetchPropertyStaticMapImageByParcelIdHelper = async (parcelId: string): Promise<Buffer> => {
  console.log(`[EGISClient] Starting fetchPropertyStaticMapImageByParcelId for parcelId: ${parcelId}`);

  try {
    // First, let's check the map service information to understand available layers
    console.log("[EGISClient] Checking map service information...");
    const serviceInfoUrl = `${baseUrl}/0?f=json`;
    const serviceInfoResponse = await egisFetch(serviceInfoUrl);
    if (serviceInfoResponse.ok) {
      const serviceInfo = await serviceInfoResponse.json();
      console.log("[EGISClient] Map service layers:", serviceInfo.layers?.map((l: any) => ({id: l.id, name: l.name})));
    }

    // Get the property geometry to determine the bounding box
    const geometryQuery = `?where=PID='${parcelId}'&returnGeometry=true&outFields=PID&f=json`;

    let geometryFeatures: ArcGISFeature[] = [];
    try {
      console.log(`[EGISClient] Static map geometry query: ${geometryQuery}`);
      console.log(`[EGISClient] Full static map geometry URL: ${geomertricDataLayerUrl}/query${geometryQuery}`);

      geometryFeatures = await fetchEGISData(geomertricDataLayerUrl, geometryQuery);
      console.log(`[EGISClient] Geometry data found: ${geometryFeatures.length} records`);
    } catch (error) {
      console.log(`[EGISClient] Geometry query failed: ${geometryQuery}`, error);
      throw new Error(`No property geometry found for parcelId: ${parcelId}`);
    }

    if (geometryFeatures.length === 0) {
      console.log(`[EGISClient] No property geometry found for parcelId: ${parcelId}`);
      throw new Error(`No property geometry found for parcelId: ${parcelId}`);
    }

    const feature = geometryFeatures[0];
    const geometry = feature.geometry;

    if (!geometry || !geometry.rings) {
      console.log(`[EGISClient] No valid geometry found for parcelId: ${parcelId}`);
      throw new Error(`No valid geometry found for parcelId: ${parcelId}`);
    }

    console.log("[EGISClient] Geometry spatial reference:", geometry.spatialReference);
    console.log("[EGISClient] Geometry rings count:", geometry.rings.length);

    // Calculate bounding box from the geometry rings
    let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;

    geometry.rings.forEach((ring: number[][], ringIndex: number) => {
      console.log(`[EGISClient] Processing ring ${ringIndex} with ${ring.length} points`);
      ring.forEach(([x, y], pointIndex: number) => {
        if (pointIndex < 5) { // Log first 5 points for debugging
          console.log(`[EGISClient] Point ${pointIndex}: (${x}, ${y})`);
        }
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      });
    });

    // Validate bounding box values
    if (!isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) {
      throw new Error(`Invalid bounding box calculated: minX=${minX}, minY=${minY}, maxX=${maxX}, maxY=${maxY}`);
    }

    // Add padding to the bounding box (40% on each side for 2x zoom out)
    const paddingX = Math.max((maxX - minX) * 0.4, 100); // Minimum 100 units padding
    const paddingY = Math.max((maxY - minY) * 0.4, 100);

    const bbox = [
      minX - paddingX,
      minY - paddingY,
      maxX + paddingX,
      maxY + paddingY,
    ];

    console.log(`[EGISClient] Calculated bounding box: [${bbox.join(", ")}]`);

    // Try different export configurations
    const exportConfigs = [
      {
        bboxSR: "2249",
        imageSR: "2249",
        size: "512,512",
        layers: "0",
        description: "MA State Plane, layers=0, 512x512",
      },
      {
        bboxSR: "2249",
        imageSR: "2249",
        size: "512,512",
        layers: "show:0",
        description: "MA State Plane, layers=show:0, 512x512",
      },
      {
        bboxSR: "2249",
        imageSR: "2249",
        size: "512,512",
        layers: "0",
        format: "jpg",
        description: "MA State Plane, JPG format, 512x512",
      },
      {
        bboxSR: "2249",
        imageSR: "2249",
        size: "512,512",
        layers: "0",
        format: "png",
        transparent: "true",
        description: "MA State Plane, transparent PNG, 512x512",
      },
    ];

    for (const config of exportConfigs) {
      try {
        console.log(`[EGISClient] Trying export config: ${config.description}`);

        const exportUrl = `${geomertricDataLayerUrl.replace("/0", "")}/export`;
        const exportParams = new URLSearchParams({
          bbox: bbox.join(","),
          bboxSR: config.bboxSR,
          imageSR: config.imageSR,
          size: config.size,
          layers: config.layers,
          format: config.format || "png",
          transparent: config.transparent || "false",
          f: "image",
        });

        const fullExportUrl = `${exportUrl}?${exportParams.toString()}`;
        console.log(`[EGISClient] Requesting static map image from: ${fullExportUrl}`);

        const response = await egisFetch(fullExportUrl);

        if (response.ok) {
          // Get the image data as ArrayBuffer and convert to Buffer
          const imageArrayBuffer = await response.arrayBuffer();
          const imageBuffer = Buffer.from(imageArrayBuffer);

          console.log(`[EGISClient] Successfully generated static map image for parcelId: ${parcelId}, size: ${imageBuffer.length} bytes using config: ${config.description}`);
          return imageBuffer;
        } else {
          // Try to get the error details from the response
          let errorDetails = "";
          try {
            const errorText = await response.text();
            errorDetails = ` - ${errorText}`;
          } catch (e) {
            errorDetails = " - Could not read error details";
          }
          console.log(`[EGISClient] Export failed with config ${config.description}: ${response.status} ${response.statusText}${errorDetails}`);
        }
      } catch (configError) {
        console.log(`[EGISClient] Export error with config ${config.description}:`, configError);
      }
    }

    // If all configs fail, throw an error
    throw new Error(`Failed to generate static map image with all coordinate system configurations for parcelId: ${parcelId}`);
  } catch (error) {
    console.error(`[EGISClient] Error generating static map image for parcelId: ${parcelId}:`, error);
    throw error;
  }
};


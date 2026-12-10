# User feedback

The SPA lets residents send feedback without creating an account. Data lands in Firestore and can be exported to CSV for analysis.

## Feedback types

### Property feedback (`type: "property"`)

From a property details context:

- `parcelId`  
- `hasPositiveSentiment` (thumbs up / down style)  
- Optional `feedbackMessage`

### General feedback (`type: "general"`)

From search / not-found style flows:

- `issueType`: `not-found` | `bug` | `suggestion`  
- Optional `searchQuery`  
- Optional `feedbackMessage`

## Write path

- UI: `FeedbackSender`, `ComplexFeedbackSender`, and their containers  
- Callable: `storePropertyFeedback`  
- Storage: Firestore collection **`feedback`** with server `createdAt`

## Export path

1. HTTPS POST `exportFeedback` with internal API token  
2. Read all feedback documents  
3. Build CSV with human-readable headers (e.g. “Submission Date”, “Yes”/“No”)  
4. Upload to the project **default** Firebase Storage bucket as `feedback-export-{timestamp}.csv`  
5. Return signed download URL (short-lived, on the order of one hour)  

CLI wrapper: `cli/export_feedback.sh` (see [operations/cli.md](../operations/cli.md)).

## CSV columns (conceptual)

| Header | Meaning |
|--------|---------|
| Feedback ID | Firestore document ID |
| Feedback Type | Property vs general (friendly label) |
| Submission Date | ISO timestamp |
| Issue Category | For general feedback |
| Property Parcel ID | For property feedback |
| Positive Feedback | Yes/No sentiment |
| Search Query | When provided |
| User Message | Free text |

## Ops notes

- Export is **not** fiscal-year-specific  
- Tokens live in `cli/.env` / function env — never commit secrets  
- Checked-in sample CSVs under `cli/` (if present) are ops artifacts, not runtime dependencies

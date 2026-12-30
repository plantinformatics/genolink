# Passport Data Retrieval API

This API endpoint allows users to retrieve passport data from Genesys using either:
- A list of `accessionNumbers`
- A list of `genotypeIds`
- Or both

---

## Endpoint

**URL:**  
`/api/genesys/accession/query`  
(e.g., `https://genolink.plantinformatics.io/api/genesys/accession/query`)

**Method:**  
`POST`

**Content-Type:**  
`application/json`

---

## Request Body

| Field           | Type     | Required | Description                                                              |
|----------------|----------|----------|--------------------------------------------------------------------------|
| accessionNumbers | Array of strings | Optional | A list of accession numbers (e.g., "AGG 240 WHEA")                     |
| genotypeIds      | Array of strings | Optional | A list of genotype IDs (e.g., "AGG240WHEA2-B00003-1-09")              |

---

## Example Requests

### Example 1: Using Only `genotypeIds`

```json
{
  "genotypeIds": ["AGG240WHEA2-B00003-1-09", "AGG5259WHEA1-B00003-1-06"]
}
```
### Example 2: Using Only `accessionNumbers`

```json
{
  "accessionNumbers": ["AGG 1 WHEA", "AGG 480 WHEA"]
}
```
### Example 3: Using Both `genotypeIds` and `accessionNumbers`

```json
{
  "accessionNumbers": ["AGG 1 WHEA", "AGG 480 WHEA"],
  "genotypeIds": ["AGG240WHEA2-B00003-1-09"]
}
```

---

## Restricting Results to Genotyped Accessions

Add the query parameter `genotyped=1` to return only accessions that have genotype data:

`POST /api/genesys/accession/query?genotyped=1`

Send the ordinary filter in the body. The server decides which accessions are genotyped, using its `GENOTYPE_MAPPING_SOURCE` setting. The response format is unchanged.

To fetch further pages, send the returned `filterCode` as `f` with an empty body, for example `?f=<filterCode>&p=1`. The filter code already includes the restriction, so `genotyped=1` is not needed again.

`POST /api/genesys/overview` accepts the same parameter.

---

## Genotype Records for Known Accessions

**URL:** `/api/internalApi/genotype-records`

**Method:** `POST`

```json
{
  "accessions": ["AGG 1 WHEA", "AGG 480 WHEA"]
}
```

Send between 1 and 10,000 non-empty strings. A missing, empty, invalid or longer list returns `400` with a `message`.

The response contains every Genolink record for those accessions, whatever its status:

```json
{
  "rows": [
    {
      "Accession": "AGG 1 WHEA",
      "Sample": "AGG1WHEA1-B00001-1-01",
      "Status": "Completed",
      "ServerUrl": "https://gigwa.example.org"
    }
  ]
}
```

An accession can have several records. Accessions without a record are left out.

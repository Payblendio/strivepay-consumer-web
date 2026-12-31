# Local customer UI verification

These scripts use the existing shared Playwright runtime, or a module path supplied
through `PLAYWRIGHT_MODULE`. They launch installed Microsoft Edge headlessly.
Screenshots and reports default to the ignored `tmp/` directory.

`node scripts/qa-customer-layouts.mjs` starts a temporary Vite server on loopback
port 18083. It renders the real ready-route and workspace-picker components with
their application styles at 390, 430, 768, 1440 and 1920 pixels. Every screen is
labelled **LOCAL LAYOUT FIXTURE** and uses intercepted API responses. It checks
empty, failed, configured and long-company-name layouts, page errors and horizontal
overflow. It supplies no evidence of provider or backend workflow correctness.

`node scripts/qa-customer-workflows.mjs` requires `QA_FIXTURES_FILE`, a local JSON
configuration created alongside an isolated local API/database. The runner rejects
non-loopback URLs. It uses existing fixture storage-state files and performs no
financial submissions or invitation delivery.
The browser defaults to `Africa/Lagos` while the Docker server uses UTC, so the
same pass also detects timestamp hydration differences between server and browser.

Example configuration, using local fixture IDs and relative storage-state paths:

```json
{
  "baseURL": "http://127.0.0.1:18081",
  "personal": {
    "storageState": "personal-state.json",
    "expectedBuyCount": 2,
    "expectedSellCount": 0,
    "pendingActivityId": "<local pending fixture ID>",
    "settledActivityId": "<local settled fixture ID>",
    "receivedText": "98 USDC",
    "bankDebitId": "<local pending bank-debit fixture ID>"
  },
  "business": {
    "storageState": "business-state.json",
    "companyName": "Local QA Company Beta",
    "organizationId": "<local company Beta UUID>",
    "foreignOrganizationId": "<a company the fixture cannot access>"
  }
}
```

The actual runner captures overview/activity at five widths, pending and settled
details, an actual generated PDF receipt and CSV with received/expected columns,
a bank-debit request without fictional
crypto receipt, the company chooser, and the selected company dashboard. It checks
the selected organization cookie and a real BFF/API rejection for a foreign company.
Conversions counts exclude pending bank funding requests, which remain visible in
recent activity. The canonical summary supplies separate funding-request counts.
Quote component tests additionally verify that bank sell values before provider
fees never promise net receipt, fee units come from the response, and a network
fee already included in the quoted destination amount is not subtracted twice.
Storage-state contents and session tokens are never printed or committed. Review
the generated screenshots as well as `report.json`; passing overflow assertions
alone is not visual verification.

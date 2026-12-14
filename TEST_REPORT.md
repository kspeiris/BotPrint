# Test report

Automated verification: `npm run build` and `node --test tests/collect.test.mjs`. Proxy tests use a mocked backend.

Live browser, deployed proxy, Apps Script, and Google Sheets writes remain unverified. Set Netlify server variable `BOTPRINT_COLLECTOR_URL`; deploy current `Code.gs` as a new version; set Apps Script property `BOTPRINT_SPREADSHEET_ID` to a separate test workbook. Compare acknowledged EventIDs with rows in that workbook's `Events_V2` tab before production collection. Preserve existing browser storage during migration.

# V2 collector reliability audit

## Evidence and scope

The source code previously read every EventID in `Events_V2` for each POST while holding the Apps Script lock. The browser aborted at 10 seconds and the Netlify function at 12 seconds, while Apps Script could wait 10 seconds just for its lock. A write could therefore succeed after the browser stopped waiting. No production execution logs or Batch 2 local reports were available; the exact cause of the reported failures remains unconfirmed.

This update preserves the UI, behavioural event logic, labels, sheet columns, and existing data. `master_bot_collector_v3_1.py` is not present in this repository, so its acknowledgement timeout and diagnostic export were not changed.

## Changes

- Apps Script validates before acquiring the lock and searches the durable EventID column for IDs in the incoming batch. It keeps the lock over deduplication and append, which is necessary for concurrent idempotency. It logs lock wait, deduplication, write, and total duration. Searching per ID may still become expensive at very large sheet sizes; measure it in an isolated load test before deploying.
- Netlify caches deployment compatibility checks for one hour per warm function instance and uses a 24 second upstream timeout. A cold instance still performs a GET. Its log includes latency and acknowledgement counts.
- The browser uses a 22 second request timeout, one in-flight request, and bounded exponential retry with jitter. It only removes pending events after all batch EventIDs are acknowledged. Its console logs retry attempts, latency, and acknowledgement counts.

## Verification

`node --test tests/collect.test.mjs` passed (2 tests). `npm run build` passed. Neither validates Apps Script performance or hosting limits. A five-client load test of 120 synthetic events per client was not run because no isolated test spreadsheet/deployment was supplied. Do not send these events to the production research dataset.

## Pilot before production

1. Copy the updated Apps Script to a separate test deployment with `BOTPRINT_SPREADSHEET_ID` set to a separate test spreadsheet. Keep the production deployment and data unchanged.
2. Configure a test Netlify site or local Netlify Functions environment with that deployment URL. Check the platform's actual function timeout setting before relying on the 24 second budget.
3. Send about 120 synthetic events from each of five concurrent test clients. Retry identical IDs after a deliberately lost response and confirm each ID appears exactly once. Exercise temporary errors, lock contention, and partial acknowledgements. Compare browser pending counts, Netlify logs, Apps Script timings, and test sheet rows.
4. Compare behavioural timing with the previous version in a matched pilot. Review failed Batch 2 session IDs against sheet rows before resuming collection.

## Deployment and rollback

After the isolated pilot, deploy the Apps Script as a new version, then deploy the frontend and Netlify function. Verify the `/exec` GET response is still V2 and pilot a small, consented collection. Keep the previous Apps Script deployment version and Netlify deploy available. To roll back, restore those versions together; retain the same sheet and all existing rows. Do not restart Batch 2 or begin Batch 3 until acknowledgements and sheet rows have been reconciled.

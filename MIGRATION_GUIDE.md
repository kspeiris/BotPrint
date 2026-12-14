# V2 migration guide

1. Keep the historical `Events` worksheet unchanged.
2. Replace the Apps Script source with `google-apps-script/Code.gs` and deploy a new version of the same Web App.
3. The script creates `Events_V2` on first request and writes batches with locking and `EventID` deduplication.
4. Paste the deployment URL into BotPrint Settings. Existing local events remain available for CSV export; pending events retry from browser storage.
5. Pilot with fictional values and verify labels, timestamps, ordering, and duplicate behaviour before participant collection.

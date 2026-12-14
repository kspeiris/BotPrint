# BotPrint V2 data dictionary

`Events_V2` is append-only and preserves one row per accepted event. `EventID` is a client UUID used for idempotency; `SessionID` groups one browser research session; `Page` and `PreviousPage` are pathname-only logical routes; `PageDwellTimeMs` is the time spent on the previous route. `Timestamp` is the client ISO timestamp and `ReceivedAt` is assigned by Apps Script. `EventSequenceNumber` is monotonic within a tracker lifetime. Mouse speed is pixels/ms, scroll speed is pixels/ms, and durations are milliseconds. Keyboard events contain categories and timing only, never characters or values.

Raw events support later derivation of the 40 behavioural features and cross-session coordination analysis. Derived scores are intentionally not collected or assigned during capture. Empty values mean the modality is not applicable or was unavailable; they are not zero measurements.

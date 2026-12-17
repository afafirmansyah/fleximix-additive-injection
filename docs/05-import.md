# Import engine

Wizard: 1 select files, 2 detect format, type and columns, 3 validate structure, 4 preview, 5 review errors, duplicates, unmapped, 6 fix column mapping, date format, device mapping, 7 confirm, 8 store, 9 summary.

- Accept .csv, .xlsx, .xls with a size limit. Never execute formulas or macros.
- SHA-256 each file; an identical committed file is blocked. Copy the original into app data before parsing.
- Header matching ignores case, spaces and punctuation; a missing mandatory column stops that file.
- Mandatory (transaction): FID, Date, Start time, Totaliser Start, Totaliser End, Preset Volume. Others warn.
- Mandatory (alarm): Timestamp, Alarm_Type, Device_MAC.
- Date format is fixed: transaction files use DD/MM/YYYY; alarm files use DD/MM/YYYY HH:mm. Rows with non-matching dates are rejected with a reason; dates are never guessed.
- Transaction fingerprint: MAC + start datetime + end time + totaliser start + totaliser end. Exclude Sno (reset behaviour unknown).
- Alarm fingerprint: MAC + timestamp + type + code + source Transaction_ID. Identical events within one minute cannot be told apart; show them as duplicates.
- Conflict: same MAC + start datetime but different values. Show both, never overwrite.
- Source values are never edited in the UI. Correcting means changing parser settings or mappings and re-validating, or fixing at the source.
- Commit: one DB transaction per file; a failure rolls back only that file.
- Summary: total, imported, duplicate, rejected (includes conflicts), unmapped, warnings, time, filename. imported + duplicate + rejected = total.

## Alarm correlation
| Method | When | Confidence |
|---|---|---|
| source_id | only after Transaction_ID is confirmed to equal Sno for the same MAC and date | high |
| time_window | same MAC, alarm within start-60 s to end+60 s (configurable) | medium if one candidate, else low |
| manual | chosen by a user, audited | high |

Always display method and confidence. Unlinked alarms remain valid records.
Repeated alarm: same MAC + type + code at least 3 times within 30 minutes (configurable).
Severity comes from alarm_severity_map; unmapped codes show "unclassified".

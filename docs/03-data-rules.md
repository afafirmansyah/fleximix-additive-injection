# Source data and calculation rules

## Transaction file
`Sno., FID, Date, Start time, End Time, Totaliser Start, Totaliser End, Preset Volume, TT Comp, Start Epoch, End Epoch, PPM`
Sample: `4, 90:E5:B1:D8:1A:D4, ########, 11:59:40, 11:59:43, 4838457, 4838524, 100, 67, 1.8E+09, 1.8E+09, 100`

## Alarm file
`Transaction_ID, Timestamp, Alarm_Type, Alarm_Code, Alarm_Description, Device_MAC`
Sample: `18, 12/15/2026 13:09, Additive A Alarm, 4, Leak, 90:E5:B1:D8:1A:D4`

## Parser traps
- `########` is Excel display overflow. If it is literally in the file, the date is missing: reject the row and ask for the original device file.
- `1.8E+09` in CSV has lost precision (usually re-saved by Excel). Do not reconstruct. Keep raw text, set epoch NULL, warn, use Date + time. In XLSX read the numeric cell, not the displayed text.
- Read CSV fields as text first. Convert Excel serial dates/times from cell values.
- Date format is fixed: transaction files use DD/MM/YYYY; alarm files use DD/MM/YYYY HH:mm. Rows with non-matching dates are rejected with a reason; dates are never guessed.
- Timestamps are device local time, stored as ISO-8601 local text plus a configured timezone (default Asia/Jakarta, unconfirmed).
- End earlier than start: flag possible midnight crossing; add a day only if epochs or the user confirm.
- MAC: trim, uppercase, colon separated; keep the raw value.
- Tell users not to open and re-save device files in Excel before importing.

## Formulas (candidates until validated)
| Name | Formula |
|---|---|
| totaliser_delta | end - start |
| issued | totaliser_delta (source configurable) |
| difference | issued - preset |
| deviation_pct | difference / preset * 100; NULL if preset is 0 or missing |
| duration_s | end - start; NULL if invalid |

**Observation from the sample:** 4838524 - 4838457 = 67, equal to TT Comp (67), while Preset is 100 and duration 3 s. Either delivery was 33% under preset, or units/meanings differ. One row proves nothing.

- Rules live in `core` behind a versioned `CalcConfig` (issued source, unit labels, scale, thresholds). Reports print the rule version.
- Unconfirmed units are labelled "(unit unconfirmed)". Do not copy the old report's "PPM" labels for volumes.
- Negative delta: flag abnormal. Apply rollover only when the counter maximum is configured.
- Aggregates exclude NULL deviations and show how many. Report mean deviation and total-based deviation.
- "Total additive consumption" = sum of issued.

## Test vectors
| start | end | preset | delta | difference | pct |
|---|---|---|---|---|---|
| 4838457 | 4838524 | 100 | 67 | -33 | -33.00 |
| 1000 | 1100 | 100 | 100 | 0 | 0.00 |
| 1000 | 1105 | 100 | 105 | 5 | 5.00 |
| 1000 | 1000 | 100 | 0 | -100 | -100.00 |
| 1000 | 990 | 100 | -10 | -110 | -110.00, flag abnormal |
| 1000 | 1010 | 0 | 10 | 10 | NULL |

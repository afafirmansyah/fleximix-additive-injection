# Dashboard and reports

All filtered by date range, site, bay, device. Aggregate in Rust/SQL, never in React.

KPIs: transactions, total issued (additive consumption), total preset, average deviation, active devices, sites, bays, alarms, critical alarms, unmapped devices, recent imports.
Charts: daily transactions, monthly consumption, consumption by site, bay and device, preset vs issued, alarms by type and over time, top devices, abnormal-deviation devices.

## Reports
| ID | Name | Contents |
|---|---|---|
| A | Detailed transaction | company, site, period, bay, device, summary, rows, totals, avg/min/max deviation, abnormal marks |
| B | Daily summary | count, preset, issued, average per transaction, active devices, alarms, abnormal |
| C | Monthly performance | volume, consumption, site/bay/device comparison, deviation and alarm trends, exceptions |
| D | Device performance | identity, site, bay, totals, deviation, durations, alarm history, indicators |
| E | Alarm | history, frequency, types, descriptions, critical, repeated, timeline |
| F | Exceptions | one row per transaction with all reasons |

Report A columns: Trx No, Date, Start, End, TT Comp, Preset, Totaliser Start, Totaliser Stop, Issued, Difference, Deviation %, Flags. A4 landscape; FID and bay go in the group header to save width.

## Exception thresholds (configurable defaults, not engineering specs)
Deviation above 5%; issued zero with preset > 0; negative delta; missing totaliser; duration above 600 s; repeated alarm; linked critical alarm.

## Export rules
- Show filters, generated time and user, rule version, unit status, page X of Y; repeat table headers.
- Colour is never the only marker.
- XLSX uses real numbers and dates, frozen header, autofilter.
- CSV/XLSX text beginning = + - @ is written as literal text (formula injection). Numbers stay numbers.
- Screen, PDF, XLSX and SQL totals reconcile exactly.

"""
Generate bulk sample CSVs for 2025 — transactions and alarms.
Format:
  Transactions: DD/MM/YYYY, epoch as 1.80E+09 (scientific, triggers warning)
  Alarms:       DD/MM/YYYY HH:mm
"""
import random
import math
from datetime import date, timedelta

DEVICES = [
    "90:E5:B1:D8:1A:D4",
    "F4:12:FA:ED:54:4C",
    "AA:BB:CC:DD:EE:FF",
    "B8:27:EB:12:34:56",
    "DC:A6:32:AB:CD:EF",
]

ALARM_TYPES = [
    ("Additive A Alarm", "4", "Leak"),
    ("Additive A Alarm", "5", "Low Flow"),
    ("Additive B Alarm", "1", "Sensor Fault"),
    ("Additive B Alarm", "2", "Over Pressure"),
    ("System Alarm",     "10", "Power Failure"),
    ("System Alarm",     "11", "Communication Error"),
    ("Flow Alarm",       "3", "No Flow Detected"),
]

PRESET = 100  # litres (unit unconfirmed)
EPOCH_SCI = "1.80E+09"

random.seed(42)

def days_in_month(year, month):
    if month == 12:
        return 31
    return (date(year, month + 1, 1) - date(year, month, 1)).days

def fmt_date(d: date) -> str:
    return d.strftime("%d/%m/%Y")

def fmt_time(h, m, s) -> str:
    return f"{h:02d}:{m:02d}:{s:02d}"

def gen_transactions(year=2025, rows_per_month=200):
    lines = ["Sno.,FID,Date,Start time,End Time,Totaliser Start,Totaliser End,Preset Volume,TT Comp,Start Epoch,End Epoch,PPM"]
    sno_counters = {mac: 1 for mac in DEVICES}
    totaliser = {mac: random.randint(1_000_000, 5_000_000) for mac in DEVICES}

    for month in range(1, 13):
        days = days_in_month(year, month)
        # distribute rows_per_month across days
        for _ in range(rows_per_month):
            day = random.randint(1, days)
            d = date(year, month, day)
            mac = random.choice(DEVICES)
            sno = sno_counters[mac]
            sno_counters[mac] += 1

            h = random.randint(6, 22)
            m = random.randint(0, 59)
            s = random.randint(0, 59)
            start_time = fmt_time(h, m, s)

            duration_s = random.randint(10, 120)
            end_s = s + duration_s
            end_m = m + end_s // 60
            end_s = end_s % 60
            end_h = h + end_m // 60
            end_m = end_m % 60
            end_h = min(end_h, 23)
            end_time = fmt_time(end_h, end_m, end_s)

            ts_start = totaliser[mac]
            # mostly normal delivery, occasionally negative delta or over-preset
            roll = random.random()
            if roll < 0.03:
                # negative delta (abnormal)
                delta = -random.randint(1, 20)
            elif roll < 0.08:
                # over-preset
                delta = PRESET + random.randint(1, 15)
            else:
                # normal: 85-105% of preset
                delta = int(PRESET * random.uniform(0.85, 1.05))

            ts_end = ts_start + delta
            totaliser[mac] = max(ts_end, ts_start + 1)  # keep monotonic for next row

            tt_comp = delta if delta > 0 else 0
            ppm = 100

            lines.append(
                f"{sno},{mac},{fmt_date(d)},{start_time},{end_time},"
                f"{ts_start},{ts_end},{PRESET},{tt_comp},"
                f"{EPOCH_SCI},{EPOCH_SCI},{ppm}"
            )

    return "\n".join(lines) + "\n"


def gen_alarms(year=2025, rows_per_month=50):
    lines = ["Transaction_ID,Timestamp,Alarm_Type,Alarm_Code,Alarm_Description,Device_MAC"]
    alarm_id = 1

    for month in range(1, 13):
        days = days_in_month(year, month)
        for _ in range(rows_per_month):
            day = random.randint(1, days)
            d = date(year, month, day)
            mac = random.choice(DEVICES)
            h = random.randint(0, 23)
            m = random.randint(0, 59)
            timestamp = f"{fmt_date(d)} {h:02d}:{m:02d}"
            atype, acode, adesc = random.choice(ALARM_TYPES)
            lines.append(f"{alarm_id},{timestamp},{atype},{acode},{adesc},{mac}")
            alarm_id += 1

    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    import os
    out_dir = os.path.dirname(os.path.abspath(__file__))

    tx_path = os.path.join(out_dir, "transactions_2025.csv")
    al_path = os.path.join(out_dir, "alarms_2025.csv")

    with open(tx_path, "w", newline="") as f:
        f.write(gen_transactions(2025, 200))
    print(f"Written {tx_path}")

    with open(al_path, "w", newline="") as f:
        f.write(gen_alarms(2025, 50))
    print(f"Written {al_path}")

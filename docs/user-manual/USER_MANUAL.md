# FlexiMix Enterprise Suite
## User Manual

**Version:** 1.0  
**Publisher:** Hectronic India Pvt Ltd  
**Document Date:** 2025  
**Classification:** Confidential

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [System Requirements](#2-system-requirements)
3. [Installation](#3-installation)
4. [First Login](#4-first-login)
5. [Application Layout](#5-application-layout)
6. [Dashboard](#6-dashboard)
7. [Transactions](#7-transactions)
8. [Alarms](#8-alarms)
9. [File Imports](#9-file-imports)
10. [Master Data](#10-master-data)
    - 10.1 [Sites](#101-sites)
    - 10.2 [Bays](#102-bays)
    - 10.3 [Devices](#103-devices)
11. [Administration](#11-administration)
    - 11.1 [User Management](#111-user-management)
    - 11.2 [Audit Logs](#112-audit-logs)
    - 11.3 [Backup and Restore](#113-backup-and-restore)
12. [Roles and Permissions](#12-roles-and-permissions)
13. [Exporting Data](#13-exporting-data)
14. [Glossary](#14-glossary)
15. [Troubleshooting](#15-troubleshooting)

---

## 1. Introduction

**FlexiMix Enterprise Suite** is an offline Windows desktop application developed by **Hectronic India Pvt Ltd** for managing FlexiMix additive dosing devices. The application enables operations teams to:

- Import transaction and alarm data from FlexiMix devices via USB
- Monitor dosing performance through an enterprise-grade dashboard
- Track alarms and correlate them with transactions
- Manage sites, bays, and device assignments
- Export reports in Excel (XLSX) and PDF formats
- Maintain a full audit trail of all user actions

The application operates **entirely offline** — no internet connection, cloud service, or telemetry is required or used at any time.

### Data Hierarchy

```
Company
  └── Site (e.g., Refinery North)
        └── Bay (e.g., Bay 01)
              └── Device (identified by MAC address)
```

---

## 2. System Requirements

| Component | Minimum Requirement |
|---|---|
| Operating System | Windows 10 (64-bit) or Windows 11 |
| Processor | Intel Core i3 or equivalent |
| RAM | 4 GB |
| Storage | 500 MB free disk space |
| Display | 1280 × 720 minimum resolution |
| Runtime | Microsoft WebView2 Runtime (included in installer) |

> **Note:** The application does not require an internet connection after installation.

---

## 3. Installation

### 3.1 Running the Installer

1. Locate the installer file: `FlexiMix Enterprise Suite_x.x.x_x64-setup.exe`
2. Double-click the installer to launch it
3. If prompted by Windows UAC, click **Yes** to allow installation
4. Follow the on-screen instructions
5. Click **Finish** when installation is complete

> **[SCREENSHOT: Windows installer welcome screen]**

### 3.2 First Launch

After installation, launch the application from:
- The **Start Menu** → FlexiMix Enterprise Suite
- The **Desktop shortcut** (if created during installation)

---

## 4. First Login

### 4.1 Default Credentials

On first launch, use the default Super Administrator credentials:

| Field | Value |
|---|---|
| Username | `hectronic` |
| Password | `FleetAccess1$` |

> **IMPORTANT:** You will be required to change this password immediately after first login. Store the new password securely.

> **[SCREENSHOT: Login screen with username and password fields]**

### 4.2 Changing Your Password

After logging in with the default credentials, the system will prompt you to set a new password:

1. Enter your **current password**
2. Enter a **new password** (minimum 8 characters)
3. Confirm the new password
4. Click **Save**

You can also change your password at any time by clicking the **key icon** at the bottom of the sidebar.

### 4.3 Account Lockout

After **5 consecutive failed login attempts**, the account is locked for **5 minutes**. An administrator can unlock the account manually from the Users page.

---

## 5. Application Layout

> **[SCREENSHOT: Full application layout showing sidebar and main content area]**

The application is divided into two main areas:

### 5.1 Sidebar (Left Panel)

The dark sidebar on the left contains navigation grouped into three sections:

**Operations**
- Dashboard
- Transactions
- Alarms
- File Imports *(Operator and above)*

**Master Data** *(Admin and above)*
- Sites
- Bays
- Devices

**Administration** *(Admin and above)*
- Users
- Audit Logs
- Backup and Restore

> **Note:** Menu items are shown or hidden based on your role. See [Section 12](#12-roles-and-permissions) for details.

### 5.2 Sidebar Collapse

Click the **arrow button** at the bottom of the sidebar to collapse it to icon-only mode, giving more space to the main content area.

### 5.3 User Info

At the bottom of the sidebar, your **full name** and **role** are displayed. Click the **key icon** to change your password, or the **logout icon** to sign out.

---

## 6. Dashboard

> **[SCREENSHOT: Dashboard with KPI cards, trend charts, and breakdown table]**

The Dashboard provides a real-time overview of additive dosing operations.

### 6.1 Filter Bar

At the top of the dashboard, use the filter bar to narrow data by:

| Filter | Description |
|---|---|
| Date Range | Select start and end dates using the date picker |
| All Sites | Filter by one or more sites (multi-select) |
| All Bays | Filter by one or more bays (multi-select, filtered by selected sites) |
| All Products | Filter by one or more products/devices (multi-select) |

Click **Clear** to reset all filters. Click the **refresh icon** (top right) to reload data.

### 6.2 KPI Cards — Primary Row

| KPI | Description |
|---|---|
| Transactions | Total number of dosing transactions in the selected period |
| Total Issued (ppm) | Total additive volume issued |
| Total Preset (ppm) | Total preset (target) volume |
| Dosing Efficiency | Ratio of issued to preset — shows "On target" if ≥ 95% |
| Total Alarms | Total alarm events recorded |
| Critical Alarms | Number of alarms classified as critical (shown in red if > 0) |

### 6.3 KPI Cards — Secondary Row

| KPI | Description |
|---|---|
| Active Sites | Number of active sites in the system |
| Active Bays | Number of active bays |
| Active Devices | Number of active devices |
| Unmapped Devices | Devices not assigned to any bay (shown in red if > 0) |

### 6.4 Trend Charts

**Daily Transaction Volume** — Bar chart showing number of transactions per day.

**Daily Issued Volume (ppm)** — Area chart showing total additive issued per day.

> **[SCREENSHOT: Daily transaction volume bar chart]**

### 6.5 Consumption Breakdown

A tabbed breakdown table showing consumption by:
- **Site** — aggregated per site
- **Bay** — aggregated per bay (shown as Site / Bay)
- **Product** — aggregated per device/product

Each row shows: Name, Transactions, Issued (ppm), Preset (ppm), and a visual share bar.

> **[SCREENSHOT: Consumption breakdown table with Site tab active]**

### 6.6 Alarm Types Chart

A donut chart showing the distribution of alarm types, with a legend listing the top 6 types and their counts.

### 6.7 Issued vs Preset Chart

A grouped bar chart comparing Issued vs Preset volumes for the top 10 entries in the active breakdown tab.

### 6.8 Deviation Summary Table

A table showing deviation percentage for each entry:
- **Green** — deviation within ±5%
- **Amber** — deviation between ±5% and ±10%
- **Red** — deviation exceeds ±10%

---

## 7. Transactions

> **[SCREENSHOT: Transactions page with filter bar and table]**

The Transactions page displays all dosing transaction records imported from FlexiMix devices.

### 7.1 Filter Bar

| Filter | Description |
|---|---|
| Date Range | Filter by transaction date |
| All Sites | Multi-select site filter |
| All Bays | Multi-select bay filter (cascades from site selection) |
| All Devices | Multi-select device/product filter |

Click **Search** to apply filters. Click **Clear** to reset.

### 7.2 Table Columns

| Column | Description |
|---|---|
| Txn ID | Transaction number from the device |
| Date | Transaction date (DD/MM/YYYY) |
| Start Time | Start time of the transaction |
| End Time | End time of the transaction |
| Site | Site name (or "Unmapped" if not assigned) |
| Bay | Bay number |
| Product | Device product name |
| Start Totalizer | Totalizer reading at start |
| End Totalizer | Totalizer reading at end |
| Temp. Comp. (ltrs) | Temperature compensation value |
| Preset (ppm) | Target preset volume |
| Issued (ppm) | Calculated issued volume |
| Variance (ppm) | Difference between issued and preset |
| Deviation % | Percentage deviation from preset |

Click any column header to sort. Click again to reverse sort order.

### 7.3 Transaction Detail

Click any row to open the **Transaction Detail** popup showing all fields including raw source data.

> **[SCREENSHOT: Transaction detail modal]**

### 7.4 Exporting Transactions

Click the **Export** dropdown button to export the current filtered dataset:

- **Excel (.xlsx)** — Opens a native Save dialog; saves all filtered rows
- **PDF Document** — Generates a formatted A4 landscape PDF with Hectronic branding

> **[SCREENSHOT: Export dropdown with Excel and PDF options]**

---

## 8. Alarms

> **[SCREENSHOT: Alarms page with filter bar and table]**

The Alarms page displays all alarm events recorded by FlexiMix devices.

### 8.1 Filter Bar

| Filter | Description |
|---|---|
| Date Range | Filter by alarm timestamp |
| All Sites | Multi-select site filter |
| All Bays | Multi-select bay filter |
| All Products | Multi-select product/device filter |

### 8.2 Table Columns

| Column | Description |
|---|---|
| Src Txn ID | Source transaction ID linked to this alarm |
| Timestamp | Date and time of the alarm |
| Type | Alarm type code from the device |
| Code | Alarm sub-code |
| Description | Alarm description shown as a color-coded badge |
| Site | Site where the alarm occurred |
| Bay | Bay number |
| Product | Device product name |

### 8.3 Description Badges

Alarm descriptions are displayed as color-coded badges based on keywords:

| Color | Keywords | Meaning |
|---|---|---|
| Red | error, fail, fault, critical, emergency | Critical issue |
| Amber | warn, high, exceed, over, limit | Warning condition |
| Green | ok, success, normal, clear, reset, start, stop, complete | Normal/resolved |
| Blue | info, status, update, change, connect, disconnect | Informational |
| Grey | (other) | Unclassified |

### 8.4 Alarm Detail

Click any row to open the **Alarm Detail** popup showing all fields including the description badge.

> **[SCREENSHOT: Alarm detail modal]**

### 8.5 Exporting Alarms

Click the **Export** dropdown to export as Excel or PDF, identical to the Transactions export.

---

## 9. File Imports

> **[SCREENSHOT: File Imports page with wizard steps]**

The File Imports page provides a guided wizard for importing transaction or alarm data files from FlexiMix devices.

### 9.1 Supported File Formats

| Format | Extension |
|---|---|
| CSV (comma-separated) | `.csv` |
| Excel 2007+ | `.xlsx` |
| Excel 97-2003 | `.xls` |

> **WARNING:** Do not open device files in Microsoft Excel before importing. Excel may alter date formats and corrupt the data.

### 9.2 Import Wizard Steps

**Step 1 — Select File**

1. Click **Choose File**
2. Navigate to the USB drive or folder containing the device file
3. Select the file and click **Open**

> **[SCREENSHOT: File selection step with Choose File button]**

**Step 2 — Settings**

1. Select the **File Type**:
   - **Transaction file** — for dosing transaction records
   - **Alarm file** — for alarm event records
2. Review the date format note
3. Click **Import File** to proceed

> **[SCREENSHOT: Settings step with file type dropdown]**

**Step 3 — Importing**

The system processes the file. A loading indicator is shown during import.

**Step 4 — Summary**

After import, a summary is displayed:

| Metric | Description |
|---|---|
| Total rows | Total rows found in the file |
| Imported | Successfully imported rows |
| Duplicates | Rows already in the database (skipped) |
| Rejected | Rows with invalid data (e.g., bad date format) |
| Unmapped | Rows where the device has no bay assignment |
| Warnings | Rows imported with minor data quality warnings |

> **[SCREENSHOT: Import summary with metric cards]**

Click **View issues** to see details of rejected or duplicate rows.

Click **Import another file** to start a new import.

### 9.3 Import History

Below the wizard, the **Import History** table shows all previous import batches:

| Column | Description |
|---|---|
| Date | Date and time of the import |
| Created By | Username of the user who performed the import |
| Name | Full name of the user |
| Files | Number of files in the batch |
| Total Imported | Total rows successfully imported |

---

## 10. Master Data

Master Data pages are accessible to **Admin** and **Super Admin** roles only.

### 10.1 Sites

> **[SCREENSHOT: Sites page with filter bar and table]**

Sites represent physical locations where FlexiMix devices are deployed.

**Filter Bar**
- **All Status** — Filter by Active, Inactive, or both
- **Show inactive** — Toggle to include/exclude inactive sites
- **New Site** button — Opens the create site dialog

**Table Columns:** Name, Status, Actions

**Actions per row:**
- **Edit (pencil)** — Rename the site
- **Deactivate (power)** — Soft-deactivate (data is preserved)
- **Reactivate (refresh)** — Re-enable a deactivated site
- **Delete (trash)** — Permanently delete (blocked if bays exist)

### 10.2 Bays

> **[SCREENSHOT: Bays page with filter bar and table]**

Bays are loading positions within a site. Each bay can have one active device assignment at a time.

**Filter Bar**
- **All Sites** — Multi-select to filter bays by site
- **Show inactive** — Toggle to include inactive bays
- **New Bay** button

**Table Columns:** Bay Number, Site, Status, Actions

When creating a bay, select the parent site from the dropdown.

### 10.3 Devices

> **[SCREENSHOT: Devices page with filter bar and table]**

Devices are FlexiMix dosing units identified by their MAC address (FID).

**Filter Bar**
- **All Sites** — Filter devices by their currently assigned site
- **All Bays** — Filter by bay (cascades from site selection)
- **All Products** — Filter by product name
- **Show inactive** — Toggle inactive devices
- **New Device** button

**Table Columns:** MAC Address, Product, Assignment, Status, Actions

**Assignment Badge:**
- **Green "Assigned"** — Device is currently assigned to a bay
- **Amber "Unmapped"** — Device has no active bay assignment

> **[SCREENSHOT: Devices table showing Assigned and Unmapped badges]**

**Actions per row:**
- **Edit (pencil)** — Edit the product name
- **Assign (link)** — Assign device to a bay
- **History (clock)** — View assignment history
- **Deactivate / Reactivate**
- **Delete** (blocked if transactions or alarms exist)

**Unmapped Warning:** If any devices are unmapped, a warning banner appears at the top of the table. Unmapped devices cannot link new transactions to a site/bay.

#### Assigning a Device to a Bay

1. Click the **link icon** on the device row
2. Select the target bay from the dropdown
3. Click **Assign**

The previous assignment is automatically closed with a valid_to timestamp.

#### Editing a Device Product Name

1. Click the **pencil icon** on the device row
2. Enter the product name (e.g., "FlexiMix 200")
3. Click **Save**

---

## 11. Administration

Administration pages are accessible to **Admin** and **Super Admin** roles only.

### 11.1 User Management

> **[SCREENSHOT: User Management page with filter bar and table]**

#### Filter Bar
- **All Roles** — Multi-select filter by role
- **All Status** — Filter by Active/Inactive
- **New User** button

#### Table Columns

| Column | Description |
|---|---|
| Username | Login username |
| Full Name | Display name |
| Role | Assigned role badge |
| Status | Active/Inactive badge, Must change pw, Locked indicators |
| Failed Attempts | Number of consecutive failed login attempts |
| Actions | Edit, Reset password, Unlock, Activate/Deactivate |

#### Creating a New User

1. Click **New User**
2. Fill in: Username, Full Name, Initial Password, Role
3. Click **Create**

The user will be required to change their password on first login.

> **[SCREENSHOT: New User modal]**

#### Resetting a Password

1. Click the **key icon** on the user row
2. Enter a new temporary password
3. Click **Reset**

The user will be prompted to change this password on next login.

#### Role Restrictions

- **Admin** users cannot see, create, edit, or manage **Super Admin** users
- Only **Super Admin** can assign the Super Admin role

### 11.2 Audit Logs

> **[SCREENSHOT: Audit Logs page with filter bar and table]**

The Audit Logs page records every significant action performed in the system.

#### Filter Bar
- **All Actions** — Multi-select filter by action type
- **All Names** — Multi-select filter by user full name
- **Search entity** — Text search by entity type
- **Clear** button

#### Table Columns

| Column | Description |
|---|---|
| Timestamp | Date and time of the action |
| User | Username or "system" for automated actions |
| Name | Full name of the user |
| Action | Type of action performed |
| Entity | The type of record affected |
| Entity ID | The specific record ID affected |

Common action types include: `login`, `logout`, `create_user`, `update_user`, `import_file`, `backup`, `set_alarm_severity`, `assign_device`.

### 11.3 Backup and Restore

> **[SCREENSHOT: Backup and Restore page]**

#### Creating a Backup

1. Navigate to **Administration → Backup and Restore**
2. Click **Create Backup**
3. A native Save dialog opens — choose a destination folder and filename
4. Click **Save**

The system will:
- Create a clean database copy using `VACUUM INTO`
- Verify integrity automatically
- Record the SHA-256 checksum
- Show a success toast with the first 16 characters of the SHA-256

> **Best Practice:** Save backups to an external drive or network share. Name files with the date (e.g., `fleximix-backup-2025-01-15.db`).

#### Restoring from Backup (Manual)

Restore is a manual process:

1. Click **Restore (manual)** *(Super Admin only)*
2. Note the instructions shown
3. Close the application completely
4. Replace the database file at: `%APPDATA%\com.flexidose.app\fleximix.db`
5. Restart the application

> **WARNING:** Always create a backup of the current database before restoring.

---

## 12. Roles and Permissions

The system has four roles with fixed permissions enforced at the server level:

| Feature | Super Admin | Admin | Operator | Viewer |
|---|:---:|:---:|:---:|:---:|
| Dashboard | ✓ | ✓ | ✓ | ✓ |
| View Transactions | ✓ | ✓ | ✓ | ✓ |
| View Alarms | ✓ | ✓ | ✓ | ✓ |
| Export (Excel/PDF) | ✓ | ✓ | ✓ | ✓ |
| Import Files | ✓ | ✓ | ✓ | — |
| Manage Sites/Bays | ✓ | ✓ | — | — |
| Manage Devices | ✓ | ✓ | — | — |
| Manage Users | ✓ | ✓ | — | — |
| View Audit Logs | ✓ | ✓ | — | — |
| Backup Database | ✓ | ✓ | — | — |
| Restore Database | ✓ | — | — | — |
| Manage Super Admin users | ✓ | — | — | — |

> **Security Note:** All permissions are enforced in the Rust backend. Hiding a button in the UI is not a security boundary — every command verifies the session role before executing.

---

## 13. Exporting Data

Both Transactions and Alarms support export to Excel and PDF.

### 13.1 Excel Export

1. Apply desired filters
2. Click **Export → Excel (.xlsx)**
3. A native Windows Save dialog opens
4. Choose location and filename
5. Click **Save**

The Excel file contains all filtered rows (not just the current page), with one row per record and column headers.

### 13.2 PDF Export

1. Apply desired filters
2. Click **Export → PDF Document**
3. A native Windows Save dialog opens
4. Choose location and filename
5. Click **Save**

The PDF is formatted as **A4 landscape** with:
- Hectronic logo and dark header
- Report title and date period
- Total records and generation timestamp
- Full-width data table with alternating row colors
- Page numbers in footer

> **[SCREENSHOT: Sample exported PDF showing header and table]**

---

## 14. Glossary

| Term | Definition |
|---|---|
| FID | Device identifier — the MAC address of the FlexiMix unit |
| Totalizer | Cumulative additive counter stored on the device |
| Preset | Target additive volume for a transaction (in ppm) |
| Issued | Actual additive volume dispensed (calculated from totalizer delta) |
| Temp. Comp. (ltrs) | Temperature compensation value recorded by the device |
| Variance | Difference between Issued and Preset volumes |
| Deviation % | Percentage variance relative to Preset |
| Unmapped | A device that has no active bay assignment |
| WAL | Write-Ahead Log — SQLite journaling mode for data safety |
| Fingerprint | A unique hash of key fields used to detect duplicate rows |
| Batch | A group of files imported in a single import session |
| SHA-256 | Cryptographic hash used to verify backup file integrity |

---

## 15. Troubleshooting

### 15.1 Login Issues

| Problem | Solution |
|---|---|
| "Invalid username or password" | Check caps lock; verify username spelling |
| "Account is locked" | Wait 5 minutes, or ask an Admin to unlock your account |
| "Account is inactive" | Contact your Administrator to reactivate your account |
| Forgot password | Ask an Admin to reset your password from User Management |

### 15.2 Import Issues

| Problem | Solution |
|---|---|
| File rejected — "invalid date" | Ensure dates are in DD/MM/YYYY format; do not pre-open in Excel |
| All rows are duplicates | The file has already been imported; check Import History |
| Rows show as "Unmapped" | Assign the device to a bay in Master Data → Devices |
| Import fails with error | Check that the file is not open in another application |

### 15.3 Data Not Showing in Dashboard

| Problem | Solution |
|---|---|
| No data after import | Check that the date range filter covers the imported data period |
| Site/Bay shows as "Unmapped" | The device was not assigned to a bay at the time of import |
| Transactions missing | Verify the correct file type was selected during import |

### 15.4 Export Issues

| Problem | Solution |
|---|---|
| Export button is disabled | No data matches the current filter — broaden the date range |
| PDF is blank | Ensure at least one transaction matches the filter |
| Save dialog does not appear | Check Windows default browser/WebView2 settings |

### 15.5 Performance

| Problem | Solution |
|---|---|
| Application is slow | The database may be large — create a backup and consider archiving old data |
| Import takes a long time | Large files (>10,000 rows) may take 30–60 seconds — this is normal |

---

*© 2025 Hectronic India Pvt Ltd. All rights reserved.*  
*This document is confidential and intended for authorized users only.*

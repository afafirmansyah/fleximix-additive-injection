"""
FlexiMix Enterprise Suite — User Manual Word Generator
Generates USER_MANUAL.docx from structured content.
Run: py -3 generate_manual.py
"""

from docx import Document
from docx.shared import Pt, Cm, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import copy

# ── Brand colours ──────────────────────────────────────────────────────────────
RED       = RGBColor(0xDB, 0x0B, 0x31)   # Hectronic red
DARK      = RGBColor(0x1E, 0x29, 0x3B)   # Sidebar dark slate
LIGHT_BG  = RGBColor(0xF8, 0xF8, 0xFC)   # Alternate row
MID_GREY  = RGBColor(0x64, 0x74, 0x8B)   # Muted text
WHITE     = RGBColor(0xFF, 0xFF, 0xFF)
BLACK     = RGBColor(0x0F, 0x17, 0x2A)

def set_cell_bg(cell, rgb: RGBColor):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    hex_color = f"{rgb[0]:02X}{rgb[1]:02X}{rgb[2]:02X}"
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), hex_color)
    tcPr.append(shd)

def set_cell_border(cell, top=None, bottom=None, left=None, right=None):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = OxmlElement('w:tcBorders')
    for side, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        if val:
            el = OxmlElement(f'w:{side}')
            el.set(qn('w:val'), val.get('val', 'single'))
            el.set(qn('w:sz'), str(val.get('sz', 4)))
            el.set(qn('w:color'), val.get('color', '000000'))
            tcBorders.append(el)
    tcPr.append(tcBorders)

def add_heading(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    run = p.runs[0] if p.runs else p.add_run(text)
    if level == 1:
        run.font.color.rgb = DARK
        run.font.size = Pt(18)
        run.font.bold = True
        p.paragraph_format.space_before = Pt(18)
        p.paragraph_format.space_after = Pt(6)
    elif level == 2:
        run.font.color.rgb = RED
        run.font.size = Pt(14)
        run.font.bold = True
        p.paragraph_format.space_before = Pt(14)
        p.paragraph_format.space_after = Pt(4)
    elif level == 3:
        run.font.color.rgb = DARK
        run.font.size = Pt(12)
        run.font.bold = True
        p.paragraph_format.space_before = Pt(10)
        p.paragraph_format.space_after = Pt(3)
    return p

def add_para(doc, text, bold=False, italic=False, color=None, size=10, space_after=4):
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    if color:
        run.font.color.rgb = color
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(0)
    return p

def add_note(doc, text, kind='note'):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.5)
    p.paragraph_format.space_after = Pt(6)
    color = RGBColor(0x1D, 0x4E, 0xD8) if kind == 'note' else RGBColor(0xB4, 0x5A, 0x09)
    prefix = "NOTE: " if kind == 'note' else "WARNING: "
    r1 = p.add_run(prefix)
    r1.font.bold = True
    r1.font.color.rgb = color
    r1.font.size = Pt(9)
    r2 = p.add_run(text)
    r2.font.size = Pt(9)
    r2.font.italic = True
    r2.font.color.rgb = MID_GREY
    return p

def add_screenshot_placeholder(doc, caption):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(f"[ SCREENSHOT: {caption} ]")
    run.font.size = Pt(9)
    run.font.italic = True
    run.font.color.rgb = MID_GREY
    # Add a light border box effect via shading on a 1-cell table
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    cell.width = Cm(14)
    set_cell_bg(cell, RGBColor(0xF1, 0xF5, 0xF9))
    cp = cell.paragraphs[0]
    cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cp.paragraph_format.space_before = Pt(10)
    cp.paragraph_format.space_after = Pt(10)
    r = cp.add_run(f"[ SCREENSHOT: {caption} ]")
    r.font.size = Pt(9)
    r.font.italic = True
    r.font.color.rgb = MID_GREY
    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return tbl

def add_table(doc, headers, rows, col_widths=None):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.style = 'Table Grid'
    tbl.alignment = WD_TABLE_ALIGNMENT.LEFT

    # Header row
    hdr = tbl.rows[0]
    for i, h in enumerate(headers):
        cell = hdr.cells[i]
        set_cell_bg(cell, DARK)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = p.add_run(h)
        run.font.bold = True
        run.font.color.rgb = WHITE
        run.font.size = Pt(9)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    # Data rows
    for ri, row in enumerate(rows):
        tr = tbl.rows[ri + 1]
        bg = LIGHT_BG if ri % 2 == 0 else WHITE
        for ci, val in enumerate(row):
            cell = tr.cells[ci]
            set_cell_bg(cell, bg)
            p = cell.paragraphs[0]
            run = p.add_run(str(val))
            run.font.size = Pt(9)
            run.font.color.rgb = BLACK
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    # Column widths
    if col_widths:
        for i, w in enumerate(col_widths):
            for row in tbl.rows:
                row.cells[i].width = Cm(w)

    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return tbl

def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.left_indent = Cm(0.5 + level * 0.5)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run(text)
    run.font.size = Pt(10)
    return p

def add_numbered(doc, text):
    p = doc.add_paragraph(style='List Number')
    p.paragraph_format.left_indent = Cm(0.5)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run(text)
    run.font.size = Pt(10)
    return p

def page_break(doc):
    doc.add_page_break()

# ── Build document ─────────────────────────────────────────────────────────────
doc = Document()

# Page margins
for section in doc.sections:
    section.top_margin    = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin   = Cm(2.5)
    section.right_margin  = Cm(2.5)

# Default font
style = doc.styles['Normal']
style.font.name = 'Calibri'
style.font.size = Pt(10)
style.font.color.rgb = BLACK

# ── Cover Page ─────────────────────────────────────────────────────────────────
cover = doc.add_paragraph()
cover.paragraph_format.space_before = Pt(60)
cover.paragraph_format.space_after  = Pt(4)
cover.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = cover.add_run("FlexiMix Enterprise Suite")
r.font.size = Pt(28)
r.font.bold = True
r.font.color.rgb = DARK

p2 = doc.add_paragraph()
p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
r2 = p2.add_run("User Manual")
r2.font.size = Pt(20)
r2.font.color.rgb = RED
r2.font.bold = True

doc.add_paragraph()
p3 = doc.add_paragraph()
p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
r3 = p3.add_run("Version 1.0  |  2025")
r3.font.size = Pt(11)
r3.font.color.rgb = MID_GREY

doc.add_paragraph()
p4 = doc.add_paragraph()
p4.alignment = WD_ALIGN_PARAGRAPH.CENTER
r4 = p4.add_run("Hectronic India Pvt Ltd")
r4.font.size = Pt(12)
r4.font.bold = True
r4.font.color.rgb = DARK

p5 = doc.add_paragraph()
p5.alignment = WD_ALIGN_PARAGRAPH.CENTER
r5 = p5.add_run("Confidential — For Authorized Users Only")
r5.font.size = Pt(9)
r5.font.italic = True
r5.font.color.rgb = MID_GREY

page_break(doc)

# ── Section 1: Introduction ────────────────────────────────────────────────────
add_heading(doc, "1. Introduction")
add_para(doc, "FlexiMix Enterprise Suite is an offline Windows desktop application developed by Hectronic India Pvt Ltd for managing FlexiMix additive dosing devices. The application enables operations teams to:")
for item in [
    "Import transaction and alarm data from FlexiMix devices via USB",
    "Monitor dosing performance through an enterprise-grade dashboard",
    "Track alarms and correlate them with transactions",
    "Manage sites, bays, and device assignments",
    "Export reports in Excel (XLSX) and PDF formats",
    "Maintain a full audit trail of all user actions",
]:
    add_bullet(doc, item)

add_para(doc, "The application operates entirely offline — no internet connection, cloud service, or telemetry is required or used at any time.", space_after=8)

add_heading(doc, "1.1 Data Hierarchy", level=3)
add_para(doc, "Data is organized in the following hierarchy:")
add_table(doc,
    ["Level", "Example"],
    [["Company", "Hectronic India Pvt Ltd"],
     ["Site", "Refinery North"],
     ["Bay", "Bay 01"],
     ["Device", "AA:BB:CC:DD:EE:FF (MAC address)"]],
    col_widths=[4, 12]
)

page_break(doc)

# ── Section 2: System Requirements ────────────────────────────────────────────
add_heading(doc, "2. System Requirements")
add_table(doc,
    ["Component", "Minimum Requirement"],
    [["Operating System", "Windows 10 (64-bit) or Windows 11"],
     ["Processor", "Intel Core i3 or equivalent"],
     ["RAM", "4 GB"],
     ["Storage", "500 MB free disk space"],
     ["Display", "1280 x 720 minimum resolution"],
     ["Runtime", "Microsoft WebView2 Runtime (included in installer)"]],
    col_widths=[5, 11]
)
add_note(doc, "The application does not require an internet connection after installation.")

page_break(doc)

# ── Section 3: Installation ────────────────────────────────────────────────────
add_heading(doc, "3. Installation")
add_heading(doc, "3.1 Running the Installer", level=2)
for step in [
    "Locate the installer file: FlexiMix Enterprise Suite_x.x.x_x64-setup.exe",
    "Double-click the installer to launch it",
    "If prompted by Windows UAC, click Yes to allow installation",
    "Follow the on-screen instructions",
    "Click Finish when installation is complete",
]:
    add_numbered(doc, step)
add_screenshot_placeholder(doc, "Windows installer welcome screen")

add_heading(doc, "3.2 First Launch", level=2)
add_para(doc, "After installation, launch the application from:")
add_bullet(doc, "Start Menu -> FlexiMix Enterprise Suite")
add_bullet(doc, "Desktop shortcut (if created during installation)")

page_break(doc)

# ── Section 4: First Login ─────────────────────────────────────────────────────
add_heading(doc, "4. First Login")
add_heading(doc, "4.1 Default Credentials", level=2)
add_para(doc, "On first launch, use the default Super Administrator credentials:")
add_table(doc,
    ["Field", "Value"],
    [["Username", "hectronic"],
     ["Password", "FleetAccess1$"]],
    col_widths=[4, 12]
)
add_note(doc, "You will be required to change this password immediately after first login. Store the new password securely.", kind='warning')
add_screenshot_placeholder(doc, "Login screen with username and password fields")

add_heading(doc, "4.2 Changing Your Password", level=2)
add_para(doc, "After logging in with the default credentials, the system will prompt you to set a new password:")
for step in [
    "Enter your current password",
    "Enter a new password (minimum 8 characters)",
    "Confirm the new password",
    "Click Save",
]:
    add_numbered(doc, step)
add_para(doc, "You can also change your password at any time by clicking the key icon at the bottom of the sidebar.", space_after=6)

add_heading(doc, "4.3 Account Lockout", level=2)
add_para(doc, "After 5 consecutive failed login attempts, the account is locked for 5 minutes. An administrator can unlock the account manually from the Users page.")

page_break(doc)

# ── Section 5: Application Layout ─────────────────────────────────────────────
add_heading(doc, "5. Application Layout")
add_screenshot_placeholder(doc, "Full application layout showing sidebar and main content area")
add_para(doc, "The application is divided into two main areas:")

add_heading(doc, "5.1 Sidebar (Left Panel)", level=2)
add_para(doc, "The dark sidebar on the left contains navigation grouped into three sections:")

add_para(doc, "Operations", bold=True)
for item in ["Dashboard", "Transactions", "Alarms", "File Imports (Operator and above)"]:
    add_bullet(doc, item, level=1)

add_para(doc, "Master Data (Admin and above)", bold=True)
for item in ["Sites", "Bays", "Devices"]:
    add_bullet(doc, item, level=1)

add_para(doc, "Administration (Admin and above)", bold=True)
for item in ["Users", "Audit Logs", "Backup and Restore"]:
    add_bullet(doc, item, level=1)

add_note(doc, "Menu items are shown or hidden based on your role. See Section 12 for details.")

add_heading(doc, "5.2 Sidebar Collapse", level=2)
add_para(doc, "Click the arrow button at the bottom of the sidebar to collapse it to icon-only mode, giving more space to the main content area.")

add_heading(doc, "5.3 User Info", level=2)
add_para(doc, "At the bottom of the sidebar, your full name and role are displayed. Click the key icon to change your password, or the logout icon to sign out.")

page_break(doc)

# ── Section 6: Dashboard ───────────────────────────────────────────────────────
add_heading(doc, "6. Dashboard")
add_screenshot_placeholder(doc, "Dashboard with KPI cards, trend charts, and breakdown table")
add_para(doc, "The Dashboard provides a real-time overview of additive dosing operations.")

add_heading(doc, "6.1 Filter Bar", level=2)
add_table(doc,
    ["Filter", "Description"],
    [["Date Range", "Select start and end dates using the date picker"],
     ["All Sites", "Filter by one or more sites (multi-select)"],
     ["All Bays", "Filter by one or more bays (multi-select, filtered by selected sites)"],
     ["All Products", "Filter by one or more products/devices (multi-select)"]],
    col_widths=[4, 12]
)
add_para(doc, "Click Clear to reset all filters. Click the refresh icon (top right) to reload data.")

add_heading(doc, "6.2 KPI Cards — Primary Row", level=2)
add_table(doc,
    ["KPI", "Description"],
    [["Transactions", "Total number of dosing transactions in the selected period"],
     ["Total Issued (ppm)", "Total additive volume issued"],
     ["Total Preset (ppm)", "Total preset (target) volume"],
     ["Dosing Efficiency", "Ratio of issued to preset — shows 'On target' if >= 95%"],
     ["Total Alarms", "Total alarm events recorded"],
     ["Critical Alarms", "Number of critical alarms (shown in red if > 0)"]],
    col_widths=[4, 12]
)

add_heading(doc, "6.3 KPI Cards — Secondary Row", level=2)
add_table(doc,
    ["KPI", "Description"],
    [["Active Sites", "Number of active sites in the system"],
     ["Active Bays", "Number of active bays"],
     ["Active Devices", "Number of active devices"],
     ["Unmapped Devices", "Devices not assigned to any bay (shown in red if > 0)"]],
    col_widths=[4, 12]
)

add_heading(doc, "6.4 Trend Charts", level=2)
add_para(doc, "Daily Transaction Volume — Bar chart showing number of transactions per day.")
add_para(doc, "Daily Issued Volume (ppm) — Area chart showing total additive issued per day.")
add_screenshot_placeholder(doc, "Daily transaction volume bar chart and daily issued area chart")

add_heading(doc, "6.5 Consumption Breakdown", level=2)
add_para(doc, "A tabbed breakdown table showing consumption by Site, Bay, or Product. Each row shows: Name, Transactions, Issued (ppm), Preset (ppm), and a visual share bar.")
add_screenshot_placeholder(doc, "Consumption breakdown table with Site tab active")

add_heading(doc, "6.6 Alarm Types Chart", level=2)
add_para(doc, "A donut chart showing the distribution of alarm types, with a legend listing the top 6 types and their counts.")

add_heading(doc, "6.7 Issued vs Preset Chart", level=2)
add_para(doc, "A grouped bar chart comparing Issued vs Preset volumes for the top 10 entries in the active breakdown tab.")

add_heading(doc, "6.8 Deviation Summary Table", level=2)
add_table(doc,
    ["Color", "Condition", "Meaning"],
    [["Green", "Deviation within +/-5%", "On target"],
     ["Amber", "Deviation between +/-5% and +/-10%", "Minor deviation"],
     ["Red", "Deviation exceeds +/-10%", "Significant deviation"]],
    col_widths=[3, 6, 7]
)

page_break(doc)

# ── Section 7: Transactions ────────────────────────────────────────────────────
add_heading(doc, "7. Transactions")
add_screenshot_placeholder(doc, "Transactions page with filter bar and data table")
add_para(doc, "The Transactions page displays all dosing transaction records imported from FlexiMix devices.")

add_heading(doc, "7.1 Filter Bar", level=2)
add_table(doc,
    ["Filter", "Description"],
    [["Date Range", "Filter by transaction date"],
     ["All Sites", "Multi-select site filter"],
     ["All Bays", "Multi-select bay filter (cascades from site selection)"],
     ["All Devices", "Multi-select device/product filter"]],
    col_widths=[4, 12]
)
add_para(doc, "Click Search to apply filters. Click Clear to reset.")

add_heading(doc, "7.2 Table Columns", level=2)
add_table(doc,
    ["Column", "Description"],
    [["Txn ID", "Transaction number from the device"],
     ["Date", "Transaction date (DD/MM/YYYY)"],
     ["Start Time", "Start time of the transaction"],
     ["End Time", "End time of the transaction"],
     ["Site", "Site name (or 'Unmapped' if not assigned)"],
     ["Bay", "Bay number"],
     ["Product", "Device product name"],
     ["Start Totalizer", "Totalizer reading at start"],
     ["End Totalizer", "Totalizer reading at end"],
     ["Temp. Comp. (ltrs)", "Temperature compensation value"],
     ["Preset (ppm)", "Target preset volume"],
     ["Issued (ppm)", "Calculated issued volume"],
     ["Variance (ppm)", "Difference between issued and preset"],
     ["Deviation %", "Percentage deviation from preset"]],
    col_widths=[4, 12]
)
add_para(doc, "Click any column header to sort. Click again to reverse sort order.")

add_heading(doc, "7.3 Transaction Detail", level=2)
add_para(doc, "Click any row to open the Transaction Detail popup showing all fields including raw source data.")
add_screenshot_placeholder(doc, "Transaction detail modal showing all fields")

add_heading(doc, "7.4 Exporting Transactions", level=2)
add_para(doc, "Click the Export dropdown button to export the current filtered dataset:")
add_bullet(doc, "Excel (.xlsx) — Opens a native Save dialog; saves all filtered rows")
add_bullet(doc, "PDF Document — Generates a formatted A4 landscape PDF with Hectronic branding")
add_screenshot_placeholder(doc, "Export dropdown with Excel and PDF options")

page_break(doc)

# ── Section 8: Alarms ──────────────────────────────────────────────────────────
add_heading(doc, "8. Alarms")
add_screenshot_placeholder(doc, "Alarms page with filter bar and table")
add_para(doc, "The Alarms page displays all alarm events recorded by FlexiMix devices.")

add_heading(doc, "8.1 Filter Bar", level=2)
add_table(doc,
    ["Filter", "Description"],
    [["Date Range", "Filter by alarm timestamp"],
     ["All Sites", "Multi-select site filter"],
     ["All Bays", "Multi-select bay filter"],
     ["All Products", "Multi-select product/device filter"]],
    col_widths=[4, 12]
)

add_heading(doc, "8.2 Table Columns", level=2)
add_table(doc,
    ["Column", "Description"],
    [["Src Txn ID", "Source transaction ID linked to this alarm"],
     ["Timestamp", "Date and time of the alarm"],
     ["Type", "Alarm type code from the device"],
     ["Code", "Alarm sub-code"],
     ["Description", "Alarm description shown as a color-coded badge"],
     ["Site", "Site where the alarm occurred"],
     ["Bay", "Bay number"],
     ["Product", "Device product name"]],
    col_widths=[4, 12]
)

add_heading(doc, "8.3 Description Badges", level=2)
add_table(doc,
    ["Color", "Keywords", "Meaning"],
    [["Red", "error, fail, fault, critical, emergency", "Critical issue"],
     ["Amber", "warn, high, exceed, over, limit", "Warning condition"],
     ["Green", "ok, success, normal, clear, reset, start, stop, complete", "Normal/resolved"],
     ["Blue", "info, status, update, change, connect, disconnect", "Informational"],
     ["Grey", "(other)", "Unclassified"]],
    col_widths=[3, 8, 5]
)

add_heading(doc, "8.4 Alarm Detail", level=2)
add_para(doc, "Click any row to open the Alarm Detail popup showing all fields including the description badge.")
add_screenshot_placeholder(doc, "Alarm detail modal")

add_heading(doc, "8.5 Exporting Alarms", level=2)
add_para(doc, "Click the Export dropdown to export as Excel or PDF, identical to the Transactions export.")

page_break(doc)

# ── Section 9: File Imports ────────────────────────────────────────────────────
add_heading(doc, "9. File Imports")
add_screenshot_placeholder(doc, "File Imports page showing wizard steps")
add_para(doc, "The File Imports page provides a guided wizard for importing transaction or alarm data files from FlexiMix devices.")

add_heading(doc, "9.1 Supported File Formats", level=2)
add_table(doc,
    ["Format", "Extension"],
    [["CSV (comma-separated)", ".csv"],
     ["Excel 2007+", ".xlsx"],
     ["Excel 97-2003", ".xls"]],
    col_widths=[8, 8]
)
add_note(doc, "Do not open device files in Microsoft Excel before importing. Excel may alter date formats and corrupt the data.", kind='warning')

add_heading(doc, "9.2 Import Wizard", level=2)

add_para(doc, "Step 1 — Select File", bold=True)
for step in [
    "Click Choose File",
    "Navigate to the USB drive or folder containing the device file",
    "Select the file and click Open",
]:
    add_numbered(doc, step)
add_screenshot_placeholder(doc, "File selection step with Choose File button")

add_para(doc, "Step 2 — Settings", bold=True)
for step in [
    "Select the File Type: Transaction file or Alarm file",
    "Review the date format note",
    "Click Import File to proceed",
]:
    add_numbered(doc, step)
add_screenshot_placeholder(doc, "Settings step with file type dropdown")

add_para(doc, "Step 3 — Importing", bold=True)
add_para(doc, "The system processes the file. A loading indicator is shown during import.")

add_para(doc, "Step 4 — Summary", bold=True)
add_table(doc,
    ["Metric", "Description"],
    [["Total rows", "Total rows found in the file"],
     ["Imported", "Successfully imported rows"],
     ["Duplicates", "Rows already in the database (skipped)"],
     ["Rejected", "Rows with invalid data (e.g., bad date format)"],
     ["Unmapped", "Rows where the device has no bay assignment"],
     ["Warnings", "Rows imported with minor data quality warnings"]],
    col_widths=[4, 12]
)
add_screenshot_placeholder(doc, "Import summary with metric cards")

add_heading(doc, "9.3 Import History", level=2)
add_para(doc, "Below the wizard, the Import History table shows all previous import batches:")
add_table(doc,
    ["Column", "Description"],
    [["Date", "Date and time of the import"],
     ["Created By", "Username of the user who performed the import"],
     ["Name", "Full name of the user"],
     ["Files", "Number of files in the batch"],
     ["Total Imported", "Total rows successfully imported"]],
    col_widths=[4, 12]
)

page_break(doc)

# ── Section 10: Master Data ────────────────────────────────────────────────────
add_heading(doc, "10. Master Data")
add_para(doc, "Master Data pages are accessible to Admin and Super Admin roles only.")

add_heading(doc, "10.1 Sites", level=2)
add_screenshot_placeholder(doc, "Sites page with filter bar and table")
add_para(doc, "Sites represent physical locations where FlexiMix devices are deployed.")
add_para(doc, "Filter Bar:", bold=True)
add_bullet(doc, "All Status — Filter by Active, Inactive, or both (multi-select)")
add_bullet(doc, "Show inactive — Toggle to include/exclude inactive sites")
add_bullet(doc, "New Site button — Opens the create site dialog")
add_para(doc, "Actions per row:", bold=True)
add_table(doc,
    ["Action", "Description"],
    [["Edit (pencil)", "Rename the site"],
     ["Deactivate (power)", "Soft-deactivate — data is preserved"],
     ["Reactivate (refresh)", "Re-enable a deactivated site"],
     ["Delete (trash)", "Permanently delete — blocked if bays exist"]],
    col_widths=[5, 11]
)

add_heading(doc, "10.2 Bays", level=2)
add_screenshot_placeholder(doc, "Bays page with filter bar and table")
add_para(doc, "Bays are loading positions within a site. Each bay can have one active device assignment at a time.")
add_para(doc, "Filter Bar:", bold=True)
add_bullet(doc, "All Sites — Multi-select to filter bays by site")
add_bullet(doc, "Show inactive — Toggle to include inactive bays")
add_bullet(doc, "New Bay button")
add_para(doc, "When creating a bay, select the parent site from the dropdown.")

add_heading(doc, "10.3 Devices", level=2)
add_screenshot_placeholder(doc, "Devices page with filter bar and table")
add_para(doc, "Devices are FlexiMix dosing units identified by their MAC address (FID).")
add_para(doc, "Filter Bar:", bold=True)
add_bullet(doc, "All Sites — Filter devices by their currently assigned site")
add_bullet(doc, "All Bays — Filter by bay (cascades from site selection)")
add_bullet(doc, "All Products — Filter by product name")
add_bullet(doc, "Show inactive — Toggle inactive devices")
add_bullet(doc, "New Device button")

add_para(doc, "Assignment Badges:", bold=True)
add_table(doc,
    ["Badge", "Color", "Meaning"],
    [["Assigned", "Green", "Device is currently assigned to a bay"],
     ["Unmapped", "Amber", "Device has no active bay assignment"]],
    col_widths=[4, 3, 9]
)
add_screenshot_placeholder(doc, "Devices table showing Assigned and Unmapped badges")

add_para(doc, "Actions per row:", bold=True)
add_table(doc,
    ["Action", "Description"],
    [["Edit (pencil)", "Edit the product name"],
     ["Assign (link)", "Assign device to a bay"],
     ["History (clock)", "View assignment history"],
     ["Deactivate / Reactivate", "Toggle device active status"],
     ["Delete (trash)", "Blocked if transactions or alarms exist"]],
    col_widths=[5, 11]
)

add_heading(doc, "Assigning a Device to a Bay", level=3)
for step in [
    "Click the link icon on the device row",
    "Select the target bay from the dropdown",
    "Click Assign",
]:
    add_numbered(doc, step)
add_para(doc, "The previous assignment is automatically closed with a valid_to timestamp.")

add_heading(doc, "Editing a Device Product Name", level=3)
for step in [
    "Click the pencil icon on the device row",
    "Enter the product name (e.g., FlexiMix 200)",
    "Click Save",
]:
    add_numbered(doc, step)

page_break(doc)

# ── Section 11: Administration ─────────────────────────────────────────────────
add_heading(doc, "11. Administration")
add_para(doc, "Administration pages are accessible to Admin and Super Admin roles only.")

add_heading(doc, "11.1 User Management", level=2)
add_screenshot_placeholder(doc, "User Management page with filter bar and table")
add_para(doc, "Filter Bar:", bold=True)
add_bullet(doc, "All Roles — Multi-select filter by role")
add_bullet(doc, "All Status — Filter by Active/Inactive")
add_bullet(doc, "New User button")

add_para(doc, "Table Columns:", bold=True)
add_table(doc,
    ["Column", "Description"],
    [["Username", "Login username"],
     ["Full Name", "Display name"],
     ["Role", "Assigned role badge"],
     ["Status", "Active/Inactive, Must change pw, Locked indicators"],
     ["Failed Attempts", "Number of consecutive failed login attempts"],
     ["Actions", "Edit, Reset password, Unlock, Activate/Deactivate"]],
    col_widths=[4, 12]
)

add_heading(doc, "Creating a New User", level=3)
for step in [
    "Click New User",
    "Fill in: Username, Full Name, Initial Password, Role",
    "Click Create",
]:
    add_numbered(doc, step)
add_para(doc, "The user will be required to change their password on first login.")
add_screenshot_placeholder(doc, "New User modal")

add_heading(doc, "Resetting a Password", level=3)
for step in [
    "Click the key icon on the user row",
    "Enter a new temporary password",
    "Click Reset",
]:
    add_numbered(doc, step)

add_heading(doc, "Role Restrictions", level=3)
add_bullet(doc, "Admin users cannot see, create, edit, or manage Super Admin users")
add_bullet(doc, "Only Super Admin can assign the Super Admin role")

add_heading(doc, "11.2 Audit Logs", level=2)
add_screenshot_placeholder(doc, "Audit Logs page with filter bar and table")
add_para(doc, "The Audit Logs page records every significant action performed in the system.")
add_para(doc, "Filter Bar:", bold=True)
add_bullet(doc, "All Actions — Multi-select filter by action type")
add_bullet(doc, "All Names — Multi-select filter by user full name")
add_bullet(doc, "Search entity — Text search by entity type")

add_table(doc,
    ["Column", "Description"],
    [["Timestamp", "Date and time of the action"],
     ["User", "Username or 'system' for automated actions"],
     ["Name", "Full name of the user"],
     ["Action", "Type of action performed"],
     ["Entity", "The type of record affected"],
     ["Entity ID", "The specific record ID affected"]],
    col_widths=[4, 12]
)

add_heading(doc, "11.3 Backup and Restore", level=2)
add_screenshot_placeholder(doc, "Backup and Restore page")

add_heading(doc, "Creating a Backup", level=3)
for step in [
    "Navigate to Administration -> Backup and Restore",
    "Click Create Backup",
    "A native Save dialog opens — choose a destination folder and filename",
    "Click Save",
]:
    add_numbered(doc, step)
add_para(doc, "The system creates a clean database copy, verifies integrity, and records the SHA-256 checksum.")
add_note(doc, "Best Practice: Save backups to an external drive or network share. Name files with the date (e.g., fleximix-backup-2025-01-15.db).")

add_heading(doc, "Restoring from Backup (Manual)", level=3)
add_note(doc, "Always create a backup of the current database before restoring.", kind='warning')
for step in [
    "Click Restore (manual) — Super Admin only",
    "Note the instructions shown",
    "Close the application completely",
    "Replace the database file at: %APPDATA%\\com.flexidose.app\\fleximix.db",
    "Restart the application",
]:
    add_numbered(doc, step)

page_break(doc)

# ── Section 12: Roles and Permissions ─────────────────────────────────────────
add_heading(doc, "12. Roles and Permissions")
add_para(doc, "The system has four roles with fixed permissions enforced at the server level:")
add_table(doc,
    ["Feature", "Super Admin", "Admin", "Operator", "Viewer"],
    [["Dashboard", "Yes", "Yes", "Yes", "Yes"],
     ["View Transactions", "Yes", "Yes", "Yes", "Yes"],
     ["View Alarms", "Yes", "Yes", "Yes", "Yes"],
     ["Export (Excel/PDF)", "Yes", "Yes", "Yes", "Yes"],
     ["Import Files", "Yes", "Yes", "Yes", "—"],
     ["Manage Sites/Bays", "Yes", "Yes", "—", "—"],
     ["Manage Devices", "Yes", "Yes", "—", "—"],
     ["Manage Users", "Yes", "Yes", "—", "—"],
     ["View Audit Logs", "Yes", "Yes", "—", "—"],
     ["Backup Database", "Yes", "Yes", "—", "—"],
     ["Restore Database", "Yes", "—", "—", "—"],
     ["Manage Super Admin users", "Yes", "—", "—", "—"]],
    col_widths=[7, 3, 3, 3, 3]
)
add_note(doc, "All permissions are enforced in the Rust backend. Hiding a button in the UI is not a security boundary — every command verifies the session role before executing.")

page_break(doc)

# ── Section 13: Exporting Data ─────────────────────────────────────────────────
add_heading(doc, "13. Exporting Data")
add_para(doc, "Both Transactions and Alarms support export to Excel and PDF.")

add_heading(doc, "13.1 Excel Export", level=2)
for step in [
    "Apply desired filters",
    "Click Export -> Excel (.xlsx)",
    "A native Windows Save dialog opens",
    "Choose location and filename",
    "Click Save",
]:
    add_numbered(doc, step)
add_para(doc, "The Excel file contains all filtered rows (not just the current page), with one row per record and column headers.")

add_heading(doc, "13.2 PDF Export", level=2)
for step in [
    "Apply desired filters",
    "Click Export -> PDF Document",
    "A native Windows Save dialog opens",
    "Choose location and filename",
    "Click Save",
]:
    add_numbered(doc, step)
add_para(doc, "The PDF is formatted as A4 landscape with Hectronic logo, dark header, report title, date period, total records, full-width data table with alternating row colors, and page numbers in footer.")
add_screenshot_placeholder(doc, "Sample exported PDF showing header and data table")

page_break(doc)

# ── Section 14: Glossary ───────────────────────────────────────────────────────
add_heading(doc, "14. Glossary")
add_table(doc,
    ["Term", "Definition"],
    [["FID", "Device identifier — the MAC address of the FlexiMix unit"],
     ["Totalizer", "Cumulative additive counter stored on the device"],
     ["Preset", "Target additive volume for a transaction (in ppm)"],
     ["Issued", "Actual additive volume dispensed (calculated from totalizer delta)"],
     ["Temp. Comp. (ltrs)", "Temperature compensation value recorded by the device"],
     ["Variance", "Difference between Issued and Preset volumes"],
     ["Deviation %", "Percentage variance relative to Preset"],
     ["Unmapped", "A device that has no active bay assignment"],
     ["WAL", "Write-Ahead Log — SQLite journaling mode for data safety"],
     ["Fingerprint", "A unique hash of key fields used to detect duplicate rows"],
     ["Batch", "A group of files imported in a single import session"],
     ["SHA-256", "Cryptographic hash used to verify backup file integrity"]],
    col_widths=[4, 12]
)

page_break(doc)

# ── Section 15: Troubleshooting ────────────────────────────────────────────────
add_heading(doc, "15. Troubleshooting")

add_heading(doc, "15.1 Login Issues", level=2)
add_table(doc,
    ["Problem", "Solution"],
    [["Invalid username or password", "Check caps lock; verify username spelling"],
     ["Account is locked", "Wait 5 minutes, or ask an Admin to unlock your account"],
     ["Account is inactive", "Contact your Administrator to reactivate your account"],
     ["Forgot password", "Ask an Admin to reset your password from User Management"]],
    col_widths=[7, 9]
)

add_heading(doc, "15.2 Import Issues", level=2)
add_table(doc,
    ["Problem", "Solution"],
    [["File rejected — invalid date", "Ensure dates are in DD/MM/YYYY format; do not pre-open in Excel"],
     ["All rows are duplicates", "The file has already been imported; check Import History"],
     ["Rows show as Unmapped", "Assign the device to a bay in Master Data -> Devices"],
     ["Import fails with error", "Check that the file is not open in another application"]],
    col_widths=[7, 9]
)

add_heading(doc, "15.3 Data Not Showing in Dashboard", level=2)
add_table(doc,
    ["Problem", "Solution"],
    [["No data after import", "Check that the date range filter covers the imported data period"],
     ["Site/Bay shows as Unmapped", "The device was not assigned to a bay at the time of import"],
     ["Transactions missing", "Verify the correct file type was selected during import"]],
    col_widths=[7, 9]
)

add_heading(doc, "15.4 Export Issues", level=2)
add_table(doc,
    ["Problem", "Solution"],
    [["Export button is disabled", "No data matches the current filter — broaden the date range"],
     ["PDF is blank", "Ensure at least one transaction matches the filter"],
     ["Save dialog does not appear", "Check Windows default browser/WebView2 settings"]],
    col_widths=[7, 9]
)

add_heading(doc, "15.5 Performance", level=2)
add_table(doc,
    ["Problem", "Solution"],
    [["Application is slow", "The database may be large — create a backup and consider archiving old data"],
     ["Import takes a long time", "Large files (>10,000 rows) may take 30-60 seconds — this is normal"]],
    col_widths=[7, 9]
)

# ── Footer paragraph ───────────────────────────────────────────────────────────
doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("© 2025 Hectronic India Pvt Ltd. All rights reserved.")
r.font.size = Pt(8)
r.font.italic = True
r.font.color.rgb = MID_GREY
p2 = doc.add_paragraph()
p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
r2 = p2.add_run("This document is confidential and intended for authorized users only.")
r2.font.size = Pt(8)
r2.font.italic = True
r2.font.color.rgb = MID_GREY

# ── Save ───────────────────────────────────────────────────────────────────────
output_path = "USER_MANUAL.docx"
doc.save(output_path)
print(f"Saved: {output_path}")

# Changelog

## [7.3.0] - 2027-01-01
### Improved
- Redesigned End-of-Shift Log into sleek 1-screen Express layout.
- Replaced sidebar wizard with side-by-side Time and Earnings cards.
- Collapsed off-app tips and bonuses behind inline drawer buttons.
- Added removable live summary chips for entered extras.
- Replaced optional toggles with one-click bottom pill bar.
- Unified footer into single row with Net Keep pill.
- Brightened dark-mode date picker calendar icons for readability.

## [7.2.1] - 2026-12-31
### Fixed
- Fixed March gas date landing on today in goals.
- Guarded Vault sync against stale Firebase mirror overwrites.

### Added
- Added shift count and deduction breakdown on goal cards.

## [7.2.0] - 2026-12-31
### Added
- Added Weekly and Monthly Goal Pace Tracker cards.
- Added instant Net Keep and Gross toggle switch.
- Added Mon-Sun pace tick marks and status pills.
- Added consecutive weekly goal streak counter badge.
- Added Edit Goals modal with presets and auto-fill.
- Added cloud-synced goal storage via Apps Script backend.
- Added live weekly goal ticker during active shifts.
- Added goal attainment pills to Monthly Vault views.

## [7.1.0] - 2026-12-27
### Added
- Synced shift drafts to cloud across all logged-in devices.
- Added admin-protected save, load, and clear cloud draft endpoints.
- Added automatic cloud draft sync on login and form open.
- Added three-second debounced auto-save with offline local backup.
- Cleared cloud drafts automatically after saving a finished shift.

## [7.0.4] - 2026-12-26
### Security
- Disabled anonymous Sidebar HTML on bare web app requests.
- Marked internal mutating sheet functions private with trailing underscores.
- Added spreadsheet formula escaping for shifts, gas, and expenses.

## [7.0.3] - 2026-12-26
### Improved
- Renamed active hourly chip to clear On Delivery label.
- Renamed bottom dash line to Clocked In hourly rate.

## [7.0.2] - 2026-12-26
### Improved
- Labeled Overview KPIs dynamically as Lifetime or selected year.
- Clarified Lifetime Avg Hourly Rate versus 2026/2027 yearly rates.

## [7.0.1] - 2026-12-26
### Added
- Added clickable version pill inside the top header bar.
- Added in-app update banner with one-tap Update Now button.
- Added five-minute visible-tab check for newly shipped versions.

### Fixed
- Switched Service Worker page navigations to network-first loading.
- Cleared old app caches cleanly before applying updates.

## [7.0.0] - 2026-12-26
### Added
- Added Live Shift Cockpit with real-time timer and tap counters.
- Added Best Days and Peak Hours heatmap analytics.
- Added Schedule C net and quarterly 1040-ES tax tracker.
- Added Vehicle MPG and gas station price comparison.
- Added one-click CPA CSV export and printable tax summary.
- Added reusable Edit and Delete controls across all logs.
- Added 24-hour shift duration typo warning guardrail.
- Added automatic stale-tab reload via version manifest.

### Improved
- Shrunk header to a sleek one-row command bar.
- Updated tax calculations to 2026 IRS $0.725/mi rate.
- Fixed mobile month selector arrows and button tap targets.
- Made chart toggle bar scroll cleanly on narrow screens.

### Fixed
- Fixed tax KPI wrapping and ratings mobile form grid.
- Updated Service Worker to bypass cached version checks.
- Excluded backup folders from Git and Firebase Hosting.

## [6.6.0] - 2026-12-20
### Added
- Added 1-click Merge Shifts for same-day split or crash logs.
- Added Smart Mileage Picker (Trip, Start/End Odometer, Sum Logs).
- Added same-day mileage hint inside End-of-Shift Log.
- Added mergeShifts Apps Script endpoint syncing Vault and monthly tabs.

## [6.5.2] - 2026-12-20
### Improved
- Deferred external scripts so dashboard renders without blocking.
- Deduplicated startup API calls to eliminate double backend fetches.
- Hydrated cached Vault and Expenses immediately for instant paint.
- Switched Service Worker to stale-while-revalidate for fast PWA opens.

## [6.5.1] - 2026-11-26
### Fixed
- Shortened mobile bottom nav tabs to single-word labels.
- Kept full descriptive tab titles on desktop screens.

## [6.5.0] - 2026-11-26
### Added
- Added fixed bottom navigation bar for smartphone screens.
- Added 2x2 mobile KPI grid above the fold.
- Converted mobile Shift and Gas tables into stacked cards.
- Made End-of-Shift Log full-screen on phones with zero auto-zoom.
- Added floating Quick Log cluster and iPhone safe-area padding.

## [6.4.0] - 2026-11-26
### Added
- Turned Dasher Tracker into an installable standalone Web App.
- Added Web App manifest with dark theme and splash screen.
- Added custom 192px, 512px, and iOS Home Screen icons.
- Added network-first Service Worker for instant updates and offline shell.
- Added header Install App button for Android, iOS, and Desktop.

## [6.3.0] - 2026-11-26
### Added
- Replaced static Cash Tips with multi-method Off-App Tips builder.
- Added Cash, Cash App, Venmo, Apple Pay, Zelle, PayPal, Other.
- Added colored Off-App method badges in Shift Vault Log.
- Added Off-App Tips breakdown pills in Month Spotlight.
- Preserved clean Reimbursements separation during Edit Shift and draft restore.

## [6.2.0] - 2026-11-17
### Added
- Added Month Dropdown Spotlight view for clutter-free monthly insights.
- Added Previous, Next, and Year Total quick month controls.
- Added four hero KPI cards and three breakdown cards.
- Automatically displays selected month's Shift and Gas logs below.

## [6.1.1] - 2026-11-17
### Fixed
- Removed Inspect Shift and Gas Logs dropdown from Month Cards.
- Kept clean monthly totals on cards and logs in table.

## [6.1.0] - 2026-11-17
### Added
- Redesigned Monthly Breakdown into an 8-column zero-scroll table.
- Stacked paired metrics so zero data is ever lost.
- Compacted Shift Drilldown log to fit without horizontal scroll.
- Added Compact Table and Month Cards view switcher.

## [6.0.2] - 2026-11-17
### Added
- Added stationary Next and Back buttons for one-spot clicking.
- Pressing Enter advances through inputs and into next section.
- Auto-focuses first input when stepping to a new section.

## [6.0.1] - 2026-11-17
### Fixed
- Side tabs now display only their selected page cleanly.
- Fixed squished Gas, Expense, and Ratings section cards.
- Typing gas or expenses automatically enables their save toggle.
- Added All Sections tab to view full form together.
- Widened reimbursement type dropdown so options never clip.

## [6.0.0] - 2026-11-17
### Added
- Redesigned data entry into one End-of-Shift Log screen.
- Added single Save Everything button for shift, gas, expenses.
- Added collapsible section cards with live summary chips.
- Added sticky bottom bar with live net take-home pay.
- Added automatic browser draft saving while typing entries.
- Unified Edit Shift into the same streamlined form.

## [5.2.0] - 2026-11-11
### Added
- Added date picker to every reimbursement and bonus row.
- Reimbursement dates auto-fill from the shift start date.
- Dated payouts now logged to your Vault notes.
- Editing a shift restores each reimbursement's saved date.

## [5.1.0] - 2026-11-11
### Added
- Added 1-click edit shift button across all shift views.
- Added dedicated modal to add and edit shift reimbursements.
- Added real-time auto-calculation of gross total, rate, and taxes.
- Updated Google Apps Script deployment with live shift editing sync.

## [5.0.0] - 2026-11-07
### Added
- Redesigned site into clean four-tab workspace dock.
- Added Recent Vault Shifts snapshot on Executive Overview.
- Synced Total and Lifetime Deliveries to 1,349 orders.
- Separated Monthly, Tax, and Prestige views to eliminate clutter.

## [4.2.1] - 2026-11-07
### Fixed
- Fixed real-time Total Deliveries sync after logging shifts.
- Fixed Lifetime Deliveries column offset on Platinum card.
- Added automatic Lifetime Deliveries increment on shift save.
- Bypassed Google CSV cache using live Vault shift totals.

## [4.2.0] - 2026-11-07
### Added
- Added multi-row bulk entry for Gas Fill-Ups.
- Added multi-row bulk entry for Gear and Upkeep expenses.
- Added Clean Clear buttons and auto-reset on Add Data modal.
- Added batch Gas and Expense API sync in Apps Script.

## [4.1.1] - 2026-11-07
### Fixed
- Fixed Google Sign-In popup on DasherTracker.web.app and GitHub.
- Authorized Dasher Tracker domains on Firebase Google Auth provider.
- Fixed SHA-256 admin identity hash for instant verification.
- Added popup-blocked fallback for seamless admin login.

## [4.1.0] - 2026-11-04
### Added
- Created dedicated Dasher Tracker Firebase project and database.
- Launched live hosting on official DasherTracker.web.app domain.
- Simplified Security Gate modal to one-click Google button.
- Removed exposed admin emails using SHA-256 identity hashing.

## [4.0.0] - 2026-11-04
### Added
- Upgraded site into Multi-Year Data Vault and HQ.
- Locked Add Data menu behind Google Admin sign-in.
- Added 4-in-1 Shift, Gas, Expense, and Ratings modal.
- Added Misc Pay dropdown with Reimbursement, Bonus, and notes.
- Added clickable monthly Shift and Gas drill-down drawers.

## [3.6.0] - 2026-10-23
### Fixed
- Fixed live synchronization when Google Sheet expenses are reset.
- Removed hardcoded fallback items from the expense ledger.
- Added sleek empty state display for cleared expense lists.
- Ensured instant zero balance updates on sheet reset.

## [3.5.2] - 2026-10-23
### Added
- Moved category dropdown buttons to Column B in Expenses sheet.
- Updated Google Apps Script to parse dynamic 5-column layout.
- Connected live Web App endpoint to deployment version seven.

## [3.5.0] - 2026-10-23
### Added
- Connected ledger directly to live Google Sheets Expenses tab.
- Created Expenses tab automatically inside user's Google Sheet.
- Implemented real-time Google Apps Script expenses data endpoint.
- Rendered gear and maintenance rows dynamically from live sheet.

## [3.4.0] - 2026-10-23
### Added
- Added itemized Dasher gear and supplies operating expense ledger.
- Added vehicle maintenance and wear-and-tear upkeep tracking card.
- Added True Net Take-Home Pay real financial summary strip.
- Added real-time profit margin and out-of-pocket ledger calculations.

## [3.3.0] - 2026-10-23
### Added
- Added dedicated Tax Deductions and Expense Intelligence section.
- Implemented IRS standard mileage write-off calculations at $0.67/mi.
- Added Mileage vs. Gas expense comparison advantage bar.
- Added month-by-month IRS tax deduction column in table.

## [3.2.0] - 2026-10-23
### Added
- Added dedicated Tipping and Order Intelligence Bento section.
- Added No-Tip Orders alert card and stiff rate badge.
- Added glowing segmented Tipped vs No-Tip ratio bar.
- Added Tip vs No-Tip monthly delivery chart toggle.

## [3.1.0] - 2026-10-23
### Added
- Added real-time visitor telemetry counter in header status strip.
- Implemented smart session deduplication to prevent view inflation.

## [3.0.0] - 2026-10-23
### Added
- Brand new Crimson and Obsidian dark Bento Grid redesign.
- Added live sync pulse indicator and command bar.
- Added real-time hourly rate and mileage efficiency metrics.
- New interactive earnings, gas, and mileage efficiency charts.
- Added Platinum Dasher tier prestige status shield.
- Sleek animated five-star rating breakdown progress bars.
- Modern customer compliments and feedback reaction chips.
- Upgraded monthly financial table with custom achievement tags.
- Fully responsive mobile layout with zero horizontal overflow.

## [2.5.0] - 2026-08-10
### Added
- Added visible version number badge (`v2.5.0`) in footer layout.
- Strictly enforced commit message title format (`vX.X.X : Description of work done`).

## [2.4.1] - 2026-08-10
### Fixed
- Updated CSV source URL to the official Published Google Sheet CSV endpoint (`2PACX-1v.../pub?gid=1708220782&single=true&output=csv`).
- Bumped cache key to `dasher_tracker_data_v4` for instant high-performance data loading.

## [2.4.0] - 2026-08-10
### Fixed
- Completely removed red error banner DOM creation to guarantee zero red box error messages on screen.
- Added automatic DOM cleanup for any leftover error elements on load.

## [2.3.0] - 2026-08-10
### Fixed
- Restored full export CSV endpoint to ensure 100% accurate column data across all rows (including Lifetime Deliveries: 742, Customer Rating: 5, Overall Rating: 99%, 5 Stars: 103, and all 5 Feedback badges).
- Bumped local storage cache key to `dasher_tracker_data_v3` to flush old truncated cache.

## [2.2.0] - 2026-08-10
### Fixed
- Switched CSV source URL to Google Visualization API (`gviz/tq?tqx=out:csv`). This endpoint provides direct CORS-allowed access with 0 HTTP 307 redirects or login challenges, completely eliminating browser fetch blocks and red error boxes.
- Added automatic fallback mapping for Ratings & Feedback values.

## [2.1.0] - 2026-08-10
### Fixed
- Added Smart `localStorage` Caching mechanism to instantly render data (0ms page load) and shield against Google Sheets CSV export rate limits.
- Added Anti-Rate-Limit HTML detection to catch Google Sheets redirect pages (302/429) and seamlessly display cached data.
- Removed aggressive 60-second polling interval to prevent Google Sheets IP rate-limiting.

## [2.0.2] - 2026-08-10
### Fixed
- Added dual fetch fallback (direct `fetch` with fallback to `Papa.parse(..., { download: true })`) to overcome browser CORS or network fetch blocks.
- Protected summary cards DOM structure when handling fetch errors using a non-destructive banner.
- Wrapped Chart.js renderer in safety checks to prevent ad-blockers or blocked CDN scripts from halting application execution.

## [2.0.1] - 2026-08-10
### Fixed
- Resolved undefined property crash in `processData` by declaring `totalBasePay`, `totalTips`, `totalCashTips`, `totalTaxes` and attaching `gasNum` and `hourlyRateNum` to monthly objects.
- Wrapped `processData` execution in a try/catch block to log errors and render a user-friendly error state instead of hanging indefinitely.

## [2.0.0] - 2026-08-10
### Added
- Net Profit Widget (`Total Pay - Gas`) & Gas Efficiency ROI metric (`$ Earned per $1 Gas Spent`).
- Multi-Chart Visualizer Switcher: Line (Earnings Trend), Bar (Pay vs Gas Comparison), and Donut (Income & Expense Split).
- Animated Number Count-Up effect for all summary card metrics.
- Achievement Badges in Monthly Table (🏆 Top Pay, ⚡ Peak Rate).
- Custom icons & neon glow cards for Customer Feedback compliments (💬 🛍️ 📝 😊 ⭐).

## [1.6.0] - 2026-08-10
### Added
- Redesigned Ratings & Reviews section with a dedicated Star Rating Breakdown line (5★ through 1★) featuring star graphics, rating counts, and visual gold progress bars.
- Elevated top hero metrics (Lifetime Deliveries, Customer Rating ★ 5.0, Overall Rating 99%, Unreviewed Orders).

## [1.5.0] - 2026-08-10
### Changed
- Cleaned up title text across rating and feedback cards (fixed typos, quotes, and case).
- Added star badge icon (`★`) for 5 Stars rating card and enhanced glow effects in CSS.

## [1.4.0] - 2026-08-10
### Fixed
- Bulletproofed section row parsing by checking multiple keywords (e.g., 'customer rating', '5 stars') and matching value rows using digit validation to handle multiline CSV headers like 'Above & Beyond'.

## [1.3.1] - 2026-08-10
### Fixed
- Fixed row matching for ratings/feedback sections by using substring inclusion (`.includes('lifetime')`) instead of strict string equality.

## [1.3.0] - 2026-08-10
### Added
- Added individual cards for every rating & review header from C17 to K17 (Customer Rating, Overall Rating, 5★ down to 1★, No Reviews, % No Reviews) matched directly to Row 18 values.

## [1.2.0] - 2026-08-10
### Added
- Added "Gas" expenditure data (column N / index 13 from Google Sheet Dashboard) to summary cards, monthly table, and total row.

## [1.1.4] - 2026-08-04
### Fixed
- Fixed exact header key matching for "LifeTime Deliveries" (was looking for "lifetime" instead of "lifetime deliveries").

## [1.1.3] - 2026-08-04
### Fixed
- Added cache buster query parameters (`?v=1.1.3`) to index.html to force browser cache invalidation for JavaScript and CSS updates.

## [1.1.2] - 2026-08-04
### Changed
- Merged "No Reviews" and "% No Reviews" into a single combined card.
- Added dedicated boxes for "Total Tips" and "No-Tip Orders".

## [1.1.1] - 2026-08-04
### Fixed
- Made CSV row detection for Ratings and Feedback sections resilient across all cell offsets.

## [1.1.0] - 2026-08-04
### Added
- Replicated full Google Sheet Dashboard layout.
- Added all 13 columns to the Monthly Summary table (Hours, Active Hours, Miles, Base Pay, Tips, Cash Tips, Taxes, Total, Hourly Rate, # No Tipping, % No Tipping).
- Added Grand Total row in tfoot.
- Added Dasher Ratings & Star Breakdown section cards (LifeTime, Customer Rating, Overall Rating, 5★–1★, No Reviews, % No Reviews).
- Added Customer Feedback & Compliments section badges (Communication, Order handling, Followed instructions, Friendliness, Above & Beyond).

## [1.0.0] - 2026-08-04
### Added
- Initial release of the Dasher Tracker dashboard.
- Real-time data fetching from Google Sheets CSV export.
- Premium UI with dark mode, glassmorphism, and responsive design.
- Summary metric cards for total earnings, deliveries, dash sessions, and average per delivery.
- Earnings Over Time chart using Chart.js.
- Detailed dash session table.

# HEY Arena — Two-communicator dashboard v2.4

Read-only dashboard for **Consolidated Leads** and **New Campaign Calls** only. Sasindri and Ravindu share one private access key. Individual performance is determined by the `Communicator` dropdown on each row, not by the access key. The public URL exposes aggregate performance (including communicator names); get company approval before publishing. No raw vendor details are included in the public response. No original Sheet changes are required for the connection.

## Local demo
Install Node.js 22, extract this project, open its folder in VS Code and run `npm install`, then `npm run dev`. Open http://localhost:5173. Demo data is synthetic. `npm test` runs the regression suite; `npm run build` validates the static assets.

## Connect the real spreadsheet
1. Sign into https://script.google.com/home with the account authorized to read the company spreadsheet. Create a standalone project, or open the existing v2.3 Apps Script project. Copy **all** of `google-apps-script/Code.gs` into the editor, replacing the old code. Save.
2. In Project Settings → Script properties configure `SPREADSHEET_ID` (the part between `/d/` and `/edit` in the original Sheet URL) and `GOOGLE_APPS_SCRIPT_SECRET` (random 32+ characters). Existing values can stay. If a `SHEET_TABS_JSON` override exists, remove it unless the two tab names were actually renamed.
3. Select `verifySetup` and Run; authorize the requested access if permitted. Only the authorized account's spreadsheet permissions are used. Confirm both named tabs and `Communicator` headers exist.
4. **Existing deployment:** Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy. Keep the existing `/exec` URL if the deployment ID is unchanged. **New deployment:** Deploy → New deployment → Web app → Execute as Me → Who has access: Anyone (only if authorized and permitted by Workspace policy) → Deploy. Copy `/exec` URL. The endpoint rejects GET and requires a secret in POST. Never publish the raw Sheet or share the secret with viewers.
5. `cp .env.example .env` (PowerShell: `Copy-Item .env.example .env`). Set:

```env
DEMO_MODE=false
GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
GOOGLE_APPS_SCRIPT_SECRET=YOUR_EXISTING_SCRIPT_SECRET
OWNER_ACCESS_KEY=YOUR_SHARED_TEAM_KEY
```

Generate each missing secret independently using `openssl rand -hex 32` or `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. The two secrets must differ. Existing values may be reused if kept private. Do not upload `.env` to GitHub. Restart `npm run dev` after changing config. Refresh and check the Data sources view.

## Using the dashboard
- Select Both / all records, Sasindri, Ravindu, Unassigned or Other / unmapped. All pages follow this filter; comparison always shows both people and unassigned/unmapped buckets. The shared key unlocks private meetings/follow-ups for either team member; it does not select a person. Never share the key with public dashboard viewers.
- Assign a person in the existing `Communicator` dropdown on each relevant Sheet row. A master row and a campaign row are separately attributed. No fallback to `Handled By`, names, notes or an assignment in the other tab. Do not double-count master and campaign records as a combined lead total.
- Master category/source/Lead Stage/Current Stage charts use Consolidated Leads. Campaign call attempts, call outcomes, interest, meetings and follow-ups use New Campaign Calls. Category/source enrichment uses matching contact numbers. Date filters apply to campaign call date for call KPIs, structured meeting date for the private meeting list, and follow-up date for the private follow-up list; master registry has no reliable date column. Date filters omit records with no relevant date.
- Meeting records and meeting completed indicators are not automatically confirmed partnerships. Master Current Stage `Confirmed` is shown separately. Partnership KPI stays unavailable unless explicit partnership confirmation stage values exist. Counts are based on current row values, not historical employee activity; changing the communicator changes attribution on refresh.
- Private meetings show contact numbers and latest updates. The source workbook does not have dedicated meeting date/time columns: dates buried in prose are not guessed. If authorized, add `Meeting Date` and `Meeting Time` columns to New Campaign Calls for structured upcoming dates; otherwise review Latest Update and Needs confirmation. Follow-up date flags are not a verified task completion log.
- Auto refresh every 60 seconds while the page is active; manual Refresh also available. Share dashboard copies the public URL. Public dashboard is not access-controlled and must contain only company-approved aggregates. All other tabs are excluded.

## Netlify
Push this project to a private or approved Git repository (exclude `.env` and source spreadsheets). Import it in Netlify. `netlify.toml` configures `npm run build`, `public`, `netlify/functions`, Node 22. In Project configuration → Environment variables set the four live values above, available to Functions and production. Redeploy after changing them. Test the public URL in an incognito window and confirm private data requires the shared key. Free plan and Apps Script quotas apply; live deployment/access are not tested by the packaged local tests.

## Troubleshooting
- Dashboard data unavailable: verify Apps Script was deployed as a **new version** after replacing Code.gs, URL ends `/exec`, secrets match, both tabs and headers exist, and script account can read the spreadsheet. Check Netlify function logs (no raw Sheet data should be logged).
- All individual counts zero: check whether the Communicator cells are populated. The uploaded 30 Nov workbook has 572 master and 221 campaign lead rows, all Communicator cells blank.
- No dates: do not infer dates from notes. Add structured dates only with permission.
- If the sheet is managed by a company, external publishing and anonymous Apps Script deployment require the company's approval. If Workspace blocks access, ask an administrator for an approved method; do not bypass controls.

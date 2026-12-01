Command exited with code 0.

Command output:
Unrecognised run style: 'Code Char' (Style ID: CodeChar)
# SiteTrack – Construction Monitoring & Supervision SaaS

__Product & Software Requirements Specification \(SRS\) v1\.0__

Prepared for: Product Owner · Target build environment: Google Antigravity \(agent\-first IDE\) · Release: Public multi\-tenant SaaS

*"SiteTrack" is a working title; replace it with your final brand name\.*

## 1\. Introduction

### 1\.1 Purpose

This document defines what the product must do, how it must behave, and how it should be built and released\. It is written so that both human developers and AI coding agents \(Antigravity\) can implement it module by module\.

### 1\.2 Product Summary

SiteTrack is a web and mobile \(PWA\) platform for monitoring civil construction works\. It turns a Bill of Quantities \(BOQ\) into a structured work breakdown \(WBS\), lets site staff record physical progress in quantities or percentages, compares actual against planned/BOQ values in quantity and cost, and gives consultants one place to submit Daily Progress Reports \(DPRs\) with photos, geofenced attendance, GPS coordinates and AI\-assisted analysis\.

### 1\.3 Goals

- G1: Convert a BOQ file \(Excel/PDF\) into a usable WBS and activity list in minutes, not days\.
- G2: Make daily site data capture fast, even on weak mobile networks\.
- G3: Give owners, consultants and contractors a single, trusted view of physical vs financial progress\.
- G4: Reduce fake or unverifiable reporting through geofenced attendance, GPS/time\-stamped photos and AI checks\.
- G5: Be sellable as a public, multi\-tenant SaaS with subscriptions\.

### 1\.4 Out of Scope \(v1\)

Full accounting/ERP, payroll, procurement and tendering workflows, BIM/CAD viewing, and drone/LiDAR processing\. These are listed as future phases in section 12\.

### 1\.5 Definitions

Term

Meaning

BOQ

Bill of Quantities: itemised list of work with unit, quantity and rate

WBS

Work Breakdown Structure: hierarchy of project > package > work section > activity

DPR

Daily Progress Report

Tenant

One company/organisation account in the SaaS

Geofence

Virtual boundary around a site used to validate attendance and report location

IPC

Interim Payment Certificate

## 2\. Users and Roles

Role

Typical person

Main permissions

Super Admin \(platform\)

You / your team

Manage tenants, plans, billing, system health

Organisation Admin

Company owner

Manage organisation, users, projects, subscription

Project Manager / Owner Rep

Client PMU, project director

Full project view, approvals, reports, budgets

Planner / Project Controls

Planning engineer

Import BOQ, edit WBS, schedules, baselines, analytics

Consultant Engineer / Supervisor

Resident engineer, site inspector

Submit DPR, upload photos, verify quantities, attendance

Contractor Engineer / Foreman

Contractor staff

Enter progress, see assigned activities, attendance

Viewer / Auditor

Donor, third\-party monitor

Read\-only dashboards and reports

Access is role\-based \(RBAC\) and scoped per project\. A user can hold different roles in different projects\.

## 3\. System Overview

### 3\.1 Multi\-Tenancy

- Every record belongs to a tenant \(organisation\) and, where relevant, a project\.
- Tenant isolation is enforced at database level \(row\-level security\), not only in application code\.
- Each tenant has a plan \(Free trial, Standard, Professional, Enterprise\) controlling project count, user count, storage and AI usage\.

### 3\.2 Platforms

- Responsive web application \(desktop for planners/managers\)\.
- Installable, offline\-capable PWA for site staff on Android/iOS\.
- REST/JSON API for future integrations\.

### 3\.3 Offline\-First Requirement

Site connectivity is unreliable\. The mobile PWA must let users create DPRs, mark attendance, capture photos and enter progress offline, store them locally \(IndexedDB\), and sync automatically when a connection returns, with conflict handling \(section 6\.4\)\.

## 4\. Functional Requirements

Priority key: __M__ = must\-have for MVP, __S__ = should\-have, __C__ = could\-have \(later\)\.

### 4\.1 Module A – BOQ Import, WBS and Activity Tracking

__A1\. BOQ upload \(M\)__

- Accept \.xlsx, \.xls, \.csv and text\-based \.pdf; scanned PDFs through OCR \(S\)\.
- Max file size 25 MB \(configurable per plan\)\.
- Store the original file permanently and version every re\-upload\.

__A2\. Column mapping wizard \(M\)__

- Auto\-detect header row and columns: item number, description, unit, quantity, rate, amount, remarks\.
- User can correct mapping before import; mapping is saved as a template for the tenant\.
- Detect and flag: missing units, zero/negative quantities, rate × quantity ≠ amount, duplicate item numbers, merged\-cell issues\.

__A3\. Automatic WBS and activity extraction \(M\)__

- Detect hierarchy from item numbering \(e\.g\. 1, 1\.1, 1\.1\.1\), bold/sub\-total rows, section headings, and Excel grouping\.
- Propose a WBS tree: Project > Package/Building > Work Section \(Earthwork, Concrete, Masonry, Finishes, MEP, etc\.\) > Activity\.
- AI\-assisted grouping of BOQ items into work sections and activity names "as a planner would", always shown as a __draft for human approval__\.
- Planner can drag/drop, merge, split, rename, re\-code, and re\-parent nodes; every BOQ line stays linked to exactly one activity \(or is flagged unassigned\)\.
- Bulk actions: apply WBS template, copy WBS from another project\.

__A4\. Activity data \(M\)__

- Fields: WBS code, name, linked BOQ items, unit, BOQ quantity, rate, budgeted cost, planned start/finish, duration, predecessor/successor, weightage %, responsible contractor staff, status\.
- Weightage defaults to cost share and can be overridden\.

__A5\. Progress entry \(M\)__

- Two modes per activity: __quantity\-based__ \(executed quantity this period\) or __percentage\-based__; the system converts between them using the BOQ quantity\.
- Entries are dated, attributed to a user, and carry notes, photos and location\.
- Cumulative quantity cannot exceed BOQ quantity \+ approved variation unless an override reason is entered\.
- Rules: edit window configurable; later edits require reason and create an audit entry\.
- Approval workflow \(S\): Contractor submits > Consultant verifies > Project Manager approves\. Only approved progress feeds official reports\.

__A6\. Actual vs BOQ comparison \(M\)__

- Per item/activity/section/project: BOQ qty, executed qty to date, balance, % complete, planned vs actual %, earned value \(executed qty × rate\), budgeted cost, variance\.
- Highlight over\-runs, under\-performance, and items with no progress past planned start\.
- Cost view uses BOQ rates; optional actual\-cost field \(S\) for contractor cost tracking\.
- Variation Orders \(S\): add/modify BOQ items with approval, keeping the original baseline intact\.

__A7\. Schedule and S\-curve \(S\)__

- Baseline vs actual Gantt, planned vs actual cumulative S\-curve \(physical and financial\), critical activities flagged\.
- Import/export schedule from Excel; MS Project / Primavera XER import later \(C\)\.

__A8\. Exports \(M\)__

- Progress statement, comparison sheets, and WBS to Excel and PDF with company branding\.
- IPC\-ready measurement sheet export \(S\)\.

### 4\.2 Module B – Project Information

__B1\. Project profile \(M\)__ – project name, code, client/employer, consultant, contractor\(s\), funding source, contract number, contract type, contract value, currency \(default PKR, multi\-currency supported\), start date, completion date, defects liability period, location, district/province, status\.

__B2\. Scope of work \(M\)__ – rich\-text scope description, list of sub\-projects/sites/packages \(a project can have many sites, e\.g\. hundreds of buildings\), per\-site type and status\.

__B3\. Site information \(M\)__ – site name/code, address, GPS coordinates, geofence polygon or radius, site photo, access notes, contact person, site\-specific scope and budget\.

__B4\. Budget \(M\)__ – total budgeted cost, budget by package/site/WBS section, contingency, approved variations, revised budget, amount certified/paid to date \(manual or from IPCs\), cost\-to\-complete forecast \(S\)\.

__B5\. Milestones \(M\)__ – title, description, due date, linked activities, weight, status, completion evidence \(documents/photos\), automatic status derived from linked activity progress, overdue alerts\.

__B6\. Documents \(S\)__ – contract documents, drawings, specifications, letters; folders, versions, access control, tagging by site/activity\.

__B7\. Issues, risks and RFIs \(S\)__ – log with owner, priority, due date, status, photos; link to DPR\.

### 4\.3 Module C – Staff Directory and Duties

__C1\. Staff register \(M\)__ – name, photo, CNIC/ID \(optional, encrypted\), designation, organisation \(consultant/contractor/client\), qualification, phone, email, employment start/end, status\.

__C2\. Assignment \(M\)__ – assign staff to projects and sites with role, reporting line, duties/responsibilities, assignment period, and linked WBS sections or activities they are accountable for\.

__C3\. Duty matrix \(S\)__ – responsibility chart \(RACI\) per project, printable\.

__C4\. Certifications and documents \(C\)__ – licences, safety training, expiry reminders\.

__C5\. Contractor workforce summary \(S\)__ – daily headcount by trade \(mason, steel fixer, labourer, etc\.\), equipment on site with hours\.

__C6\. User accounts \(M\)__ – invite by email/phone, assign role, enable/disable access; staff register and user accounts are linked but separate \(a staff member may exist without login\)\.

### 4\.4 Module D – Daily Progress Reporting \(DPR\)

__D1\. DPR creation \(M\)__ – one DPR per site per day\. Sections:

1. Header: project, site, date, weather, report number, author\.
2. Work executed today: select activities, enter quantity/percentage, notes \(feeds Module A\)\.
3. Manpower: headcount by trade, linked to attendance\.
4. Equipment and materials: used/received\.
5. Quality, safety and HSE: inspections, tests \(slump, cube, compaction\), observations, incidents\.
6. Photos with captions\.
7. Issues, delays and instructions\.
8. Plan for tomorrow\.
9. Sign\-off\.

Status flow: Draft > Submitted > Verified > Approved/Returned\. Locked after approval; changes need reopen with audit trail\.

__D2\. Photo and video evidence \(M\)__

- Capture in\-app or upload; auto\-stamp GPS coordinates, timestamp, device ID, and user\.
- Compress on device \(target < 800 KB per photo, original optionally kept for premium plans\)\.
- Reject or flag photos taken outside the site geofence or with timestamp mismatching report date \(EXIF/device checks\)\.
- Photos can be tagged to activity, defect or milestone, and arranged in a gallery/timeline per site\.
- Before/during/after progress comparison view \(S\)\.

__D3\. Attendance with geofencing \(M\)__

- Check\-in and check\-out from the mobile app only inside the site geofence \(radius or polygon, default 100 m, configurable\)\.
- Capture GPS coordinates, accuracy, timestamp, optional selfie\.
- Anti\-spoofing: detect mock\-location flags, impossible travel speed, repeated identical coordinates, device mismatch; suspicious records flagged, not silently rejected\.
- Offline check\-in stored locally and validated on sync using the original timestamp\.
- Manual attendance correction by authorised user, with mandatory reason and audit entry\.
- Reports: daily attendance, monthly summary, late arrivals, absentees, hours on site, per site and per person\.
- Privacy: location is collected only during check\-in/out and DPR capture, never continuous tracking \(see section 7\.3\)\.

__D4\. Site coordinates and map \(M\)__ – map view of all sites with status colour \(on track, delayed, no report today\); site boundary editing; navigation link; heatmap of reporting compliance\.

__D5\. Missing\-report tracking \(M\)__ – automatic list and notifications for sites with no DPR by a deadline time \(configurable\), escalating to the supervisor's manager\.

__D6\. AI analysis \(S for MVP basic, C for advanced\)__

AI feature

Description

Phase

BOQ understanding

Suggest WBS grouping, activity names, units normalisation, detect anomalies

MVP

DPR summary

Generate concise daily/weekly summary from DPR data for managers

MVP

Photo analysis

Classify work stage \(excavation, rebar, shuttering, concrete, brickwork, plaster, roofing, finishing\), estimate visible progress, check relevance to the reported activity

Phase 2

Safety check

Detect missing helmets/vests, unsafe conditions in photos

Phase 2

Consistency check

Flag mismatches: reported 80% but photo shows rebar only; quantity jump vs manpower; copy\-pasted notes; duplicate photos

Phase 2

Delay prediction

Predict slippage from progress trend and productivity

Phase 3

Natural\-language queries

"Which sites are behind schedule in Nowshera?" answered from project data

Phase 3

AI rules: AI output is always labelled as AI\-generated, never auto\-approves progress, can be overridden by humans, and every AI call is logged with prompt version, model and result for audit\. Use a pluggable provider layer \(e\.g\. Claude or Gemini APIs\) so models can be changed without code rewrite\.

__D7\. Report outputs \(M\)__ – DPR as branded PDF with photos, weekly and monthly progress reports auto\-compiled, shareable secure link, Excel export of data\.

### 4\.5 Module E – Dashboards and Analytics \(M\)

- Portfolio dashboard: all projects/sites, overall physical % vs planned %, budget vs earned value, delayed sites, today's DPR submission rate, attendance rate\.
- Project dashboard: S\-curve, milestone tracker, top delayed activities, recent photos, open issues\.
- Site dashboard: DPR history, attendance, activity progress, map location\.
- Filters by project, site, district, package, contractor, date range; saved views\.

### 4\.6 Module F – Notifications \(M\)

In\-app, email, push \(PWA\) and optional WhatsApp/SMS \(S\): DPR due/missing, approval requests, milestone due, over\-run alerts, suspicious attendance, weekly summary\. Users control preferences\.

### 4\.7 Module G – SaaS Administration \(M\)

- Self\-service sign\-up, email verification, tenant onboarding wizard\.
- Subscription plans, usage limits \(projects, users, storage, AI credits\), trial period\.
- Billing via Stripe plus a local payment gateway option for Pakistan \(e\.g\. bank transfer/invoice workflow, Easypaisa/JazzCash gateway when available\); invoices and receipts\.
- Super\-admin console: tenant list, impersonation with audit, feature flags, usage analytics, announcements\.
- Branding per tenant \(logo, report header colours\)\.

## 5\. Data Model \(Core Entities\)

Entity

Key fields

Tenant

id, name, plan, status, settings

User

id, tenant\_id, name, email, phone, status

Project

id, tenant\_id, name, code, client, contract\_value, currency, start, end, status

Site

id, project\_id, name, code, lat, lng, geofence \(geometry\), status

ProjectMember

project\_id, user\_id, role

StaffProfile

id, tenant\_id, user\_id \(nullable\), designation, organisation, contact

StaffAssignment

staff\_id, project\_id, site\_id, duties, from, to

BOQVersion

id, project\_id, file\_url, version, status, mapping\_json

BOQItem

id, boq\_version\_id, item\_no, description, unit, qty, rate, amount, wbs\_node\_id

WBSNode

id, project\_id, parent\_id, code, name, type, weight

Activity

id, wbs\_node\_id, planned\_start, planned\_finish, predecessor\_ids, responsible\_id

ProgressEntry

id, activity\_id, boq\_item\_id, date, qty\_executed, percent, entered\_by, status, dpr\_id

Milestone

id, project\_id, title, due\_date, weight, status

DPR

id, site\_id, date, author\_id, status, weather, notes, submitted\_at

DPRManpower / DPREquipment / DPRMaterial

dpr\_id, type, count/hours/qty

Photo

id, dpr\_id, activity\_id, url, lat, lng, taken\_at, ai\_labels

Attendance

id, user\_id, site\_id, check\_in, check\_out, lat, lng, accuracy, geofence\_ok, flags

Variation

id, project\_id, description, amount, status

Issue

id, project\_id, site\_id, title, priority, status

AuditLog

id, tenant\_id, actor, action, entity, before, after, timestamp

AIJob

id, type, input\_ref, model, output, status, cost

Key formulas:

- Executed value = Σ \(cumulative executed qty × BOQ rate\)
- Activity % complete = cumulative qty ÷ BOQ qty \(or entered %\)
- Project physical % = Σ \(activity % × weight\)
- Cost variance = executed value − planned value \(or budget − forecast cost\)
- Schedule performance = actual % ÷ planned %

## 6\. Non\-Functional Requirements

### 6\.1 Performance

- Page loads under 3 seconds on 4G; dashboard queries under 2 seconds for projects of 500 sites and 100,000 BOQ rows\.
- BOQ import of 5,000 rows processed in under 60 seconds \(background job with progress bar\)\.

### 6\.2 Availability and Reliability

- 99\.5% uptime target for v1, daily automated backups with 30\-day retention, point\-in\-time recovery, tested restore procedure\.

### 6\.3 Scalability

- Stateless application servers, horizontal scaling, object storage for media, background job queue for imports, PDF generation and AI\.

### 6\.4 Offline Sync and Conflicts

- Each offline record gets a client\-generated UUID and timestamp\.
- Sync is idempotent\. For conflicting edits, server keeps both versions for DPR text and asks the user to resolve; progress quantities use last\-approved\-wins with a flagged review\.

### 6\.5 Usability

- Mobile\-first forms with large touch targets, usable one\-handed in sunlight; English and Urdu \(RTL\) interface; simple field\-level help\.
- Minimum 3 taps to start attendance or add a progress entry\.

### 6\.6 Compatibility

- Android 8\+ Chrome, iOS 15\+ Safari, current Chrome/Edge/Firefox desktop\.

### 6\.7 Accessibility and Localisation

- WCAG 2\.1 AA targets, date/number formats and currency configurable, time zones per project \(default Asia/Karachi\)\.

## 7\. Security, Privacy and Compliance

### 7\.1 Security Controls

- HTTPS everywhere, secure password hashing \(or passwordless/OTP\), optional 2FA, session timeout, rate limiting, input validation, file\-type and malware scanning on uploads\.
- RBAC enforced in API and database \(row\-level security by tenant and project\)\.
- Encryption at rest for database and storage; sensitive fields \(ID numbers\) field\-level encrypted\.
- Signed, expiring URLs for private media; full audit log for create/update/approve/delete and exports\.
- OWASP Top 10 review before launch and a third\-party penetration test before public release\.

### 7\.2 Data Ownership

- Each tenant owns its data; export of all data on request; deletion within 30 days of account closure \(except legal retention\)\.

### 7\.3 Location and Personal Data

- Explicit consent screen for location and camera permissions; location captured only at check\-in/out and photo capture; retention period configurable; privacy policy and terms published before launch; align with applicable data\-protection law \(Pakistan's data protection regulations as they evolve, and GDPR if serving EU customers\)\.

### 7\.4 AI Governance

- Do not send personal identifiers to external AI providers unless necessary; allow tenants to disable AI; keep AI logs; human approval for any AI\-influenced progress figure\.

## 8\. Recommended Technical Architecture

Layer

Recommendation

Notes

Frontend

Next\.js \(React, TypeScript\), Tailwind CSS, shadcn/ui

PWA via service worker; i18n with RTL support

Offline

IndexedDB \(Dexie\) \+ background sync

Queue for DPR, photos, attendance

Backend

Next\.js API routes or NestJS/FastAPI

REST \+ OpenAPI spec; background workers

Database

PostgreSQL with PostGIS

Row\-level security, geofence queries

Auth

Supabase Auth / Auth\.js / Clerk

Email, phone OTP, 2FA, RBAC

Storage

S3\-compatible object storage / Supabase Storage

Image thumbnails, signed URLs

Queue

BullMQ/Redis or Supabase queues

BOQ parsing, PDF, AI jobs

File parsing

SheetJS/ExcelJS \(Excel\), pdfplumber/Camelot or an LLM document parser \(PDF\), OCR \(Tesseract/cloud OCR\)

Always human\-confirmed

Maps

MapLibre/OpenStreetMap or Google Maps

Geofence drawing

Reports

Server\-side PDF \(Playwright/React\-PDF\)

Branded templates

AI

Provider abstraction \(Claude/Gemini/OpenAI\)

Vision for photos

Payments

Stripe \+ local options

Webhooks update plan status

Hosting

Vercel \+ Supabase, or Cloud Run \+ Cloud SQL

Pick one for MVP to move fast

Observability

Sentry, uptime monitoring, structured logs

Alerts to owner

CI/CD

GitHub Actions, preview environments, automated tests

Staging and production

A monolith with clear module boundaries is recommended for v1 to keep delivery fast; split services later only when needed\.

## 9\. API Outline \(selected\)

- POST /projects, GET /projects/\{id\}, POST /projects/\{id\}/sites
- POST /projects/\{id\}/boq \(upload\), GET /boq/\{id\}/preview, POST /boq/\{id\}/map\-columns, POST /boq/\{id\}/commit
- GET /projects/\{id\}/wbs, PATCH /wbs/\{id\}, POST /wbs/ai\-suggest
- POST /activities/\{id\}/progress, GET /projects/\{id\}/comparison
- POST /sites/\{id\}/dprs, PATCH /dprs/\{id\}, POST /dprs/\{id\}/submit, POST /dprs/\{id\}/photos
- POST /attendance/check\-in, POST /attendance/check\-out, GET /sites/\{id\}/attendance
- GET /projects/\{id\}/milestones, GET /projects/\{id\}/staff
- GET /reports/progress?project=&from=&to= \(PDF/Excel\)
- Webhooks: dpr\.submitted, milestone\.overdue, progress\.approved

All endpoints are tenant\-scoped, paginated, versioned \(/v1\) and documented in OpenAPI\.

## 10\. Building It in Google Antigravity

### 10\.1 Working Method

Antigravity works best when agents get small, well\-specified tasks with clear acceptance tests\. Use this document as the source of truth\.

1. Create a new workspace/repository and add this document as /docs/SRS\.md\.
2. Add a project rules file \(e\.g\. AGENTS\.md or workspace rules\) containing: tech stack, coding conventions, folder structure, "never skip tenant\_id on queries", "write tests for every feature", "no secrets in code", and "ask before changing the data model"\.
3. Ask the planning agent to read the SRS and produce an implementation plan and task list per module before any code is written; review and approve the plan\.
4. Build in vertical slices \(database \+ API \+ UI \+ tests for one feature\), one agent task at a time, reviewing diffs and running the app after each slice\.
5. Use the browser agent for end\-to\-end checks \(login, import BOQ, submit DPR\) and keep screenshots as evidence\.
6. Commit to Git after every approved slice; use branches and pull requests even when working alone\.

### 10\.2 Suggested Starter Prompts

- *"Read /docs/SRS\.md\. Produce a phased implementation plan, repo structure and database schema \(PostgreSQL \+ PostGIS, with tenant row\-level security\)\. Do not write app code yet\."*
- *"Implement authentication, tenants, roles and project membership per sections 2 and 4\.7, with tests proving one tenant cannot read another tenant's data\."*
- *"Implement Module A1–A4: BOQ upload, column\-mapping wizard, WBS tree editor, using the sample BOQ files in /samples\. Include validation warnings and a human\-approval step\."*
- *"Implement offline\-capable DPR form and geofenced attendance per D1–D5 as a PWA, with a sync queue and tests for offline\-to\-online sync\."*

### 10\.3 Test Data

Prepare 3–5 real \(anonymised\) BOQs in different layouts \(clean Excel, messy Excel with merged cells, text PDF, scanned PDF\), a sample site with coordinates, and sample photos\. Parser quality depends heavily on this\.

## 11\. Delivery Roadmap and Public Launch

### 11\.1 Phases

Phase

Scope

Indicative duration

0 – Discovery

Finalise requirements, brand, sample data, UX wireframes

2 weeks

1 – Foundation

Auth, tenants, roles, projects, sites, staff, project info, budget, milestones

3–4 weeks

2 – BOQ and Progress

BOQ import, WBS editor, progress entry, comparison dashboards, exports

4–5 weeks

3 – DPR and Attendance

DPR, photos, geofenced attendance, offline PWA, notifications, PDF reports

4–5 weeks

4 – AI and Hardening

BOQ AI suggestions, DPR summaries, photo analysis \(basic\), security review, performance tests

3–4 weeks

5 – Private Beta

2–3 real projects, feedback, bug fixing

4 weeks

6 – Public Launch

Billing, onboarding, docs, marketing site, support process

3 weeks

Durations assume one product owner with AI\-assisted development and will vary with availability\.

### 11\.2 Launch Checklist

- Custom domain, HTTPS, transactional email domain \(SPF/DKIM\) configured\.
- Terms of Service, Privacy Policy, Data Processing and Acceptable Use policies published\.
- Subscription plans and payment flow tested end to end\.
- Backups, monitoring, error alerts and a status page live\.
- Penetration test findings resolved; load test passed\.
- In\-app onboarding tour, help centre and sample project \(demo data\)\.
- Support channel \(email/WhatsApp\) and a defect triage routine\.
- Analytics \(privacy\-respecting\) to track activation: first BOQ imported, first DPR submitted, first attendance check\-in\.

### 11\.3 Indicative Pricing Model

- Free trial \(14–30 days, 1 project\)\.
- Per\-project or per\-active\-user monthly plans; storage and AI credit add\-ons; Enterprise/annual contracts for government and donor\-funded programs with custom branding and support\.

## 12\. Future Enhancements

Primavera/MS Project integration, IPC and payment certification workflow, procurement and material inventory, quality control checklists \(ITP\), safety permits, drone imagery and 360° site capture, BIM/IFC viewer, voice\-note DPRs in Urdu, WhatsApp bot for field entries, public API marketplace\.

## 13\. Acceptance Criteria for MVP

1. A user can sign up, create an organisation, a project with multiple sites, and invite staff with roles\.
2. A planner can upload an Excel BOQ, map columns, review a proposed WBS, correct it and commit it; all BOQ amounts reconcile with the file total\.
3. Site staff can enter progress by quantity or percentage; the comparison dashboard shows BOQ vs executed quantity and cost correctly for every level of the WBS\.
4. A consultant can complete and submit a DPR with photos entirely offline and sync it later without data loss or duplication\.
5. Attendance check\-in succeeds inside the geofence, is blocked/flagged outside it, and appears in attendance reports\.
6. Project information, budget, milestones and staff assignments can be created, edited and reported on\.
7. Managers receive a missing\-report alert and an auto\-generated daily summary\.
8. Tenant data isolation, role permissions and audit logging are verified by automated tests\.
9. DPR, progress and comparison reports export to PDF/Excel with branding\.

## 14\. Risks and Mitigations

Risk

Impact

Mitigation

BOQ formats vary widely; parser errors

Wrong WBS/quantities

Preview and mapping wizard, validation checks, human approval, reconciliation of totals

Poor site connectivity

Lost or late data

Offline\-first design, background sync, small compressed uploads

GPS inaccuracy or spoofing

False attendance disputes

Accuracy thresholds, anti\-spoof flags, manual review path, selfie option

AI errors or hallucination

Wrong progress decisions

AI is advisory only, shown with confidence, always human\-approved

Data privacy complaints

Legal/reputation

Minimal location collection, consent, retention limits, clear policy

Scope creep

Delays

Strict MVP list, phased roadmap, change control

Storage and AI cost growth

Margin loss

Image compression, plan quotas, usage metering

Key\-person dependency on AI\-generated code

Maintainability

Code reviews, tests, documentation, version control from day one

## 15\. Open Questions to Confirm

1. Final product name and target market first \(Pakistan public sector, private contractors, or international\)?
2. Which BOQ formats do your first users actually have \(Excel layouts, scanned PDFs\)?
3. Is a formal approval chain \(Contractor > Consultant > Owner\) required in v1?
4. Which languages are required at launch \(English, Urdu, Pashto\)?
5. Preferred payment methods for local customers?
6. Should clients be able to white\-label the app under their own domain?
7. What data\-residency expectations exist for government or donor\-funded projects?

*End of document – v1\.0\. Recommended next step: confirm the open questions in section 15, collect sample BOQs, and start Phase 0\.*

npm notice
npm notice New major version of npm available! 11.16.0 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice

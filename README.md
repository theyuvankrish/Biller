<div align="center">

<img src="./public/favicon.svg" alt="Biller Logo" width="76" height="76" />

# Biller

**Simple, minimalist GST billing & live inventory management for Indian businesses.**

[![React](https://img.shields.io/badge/React-18.3-0F8B8D?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth%20%2B%20Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)

</div>

---

## Overview

**Biller** is a streamlined billing and stock-tracking web application designed with a flat learning curve and a crisp **Teal Blue (`#0F8B8D`)** visual system. From business onboarding to generating print-ready A4 GST Tax Invoices and financial-year reports, every workflow is built to stay fast, accurate, and clutter-free.

---

## Core Workflow

```text
Sign In / Sign Up ──► Business Profile & Logo ──► Dashboard
                                                     ├── Add Customer / Add Vendor
                                                     ├── Add Product & Opening Stock
                                                     ├── Purchase Invoice  (+ Adds Stock)
                                                     ├── Sales Invoice     (− Deducts Stock ──► A4 PDF & Print)
                                                     └── Sales & Purchase Reports (FY / Date Range PDF)
```

---

## Key Features

### 1. Business Onboarding & Branding
- **Email & Password Auth** backed by Supabase Auth with strict per-user Row-Level Security (RLS).
- **GSTIN Validation & Auto-Fill:** Validates 15-character Indian GSTINs and automatically resolves the State Code & PAN.
- **Custom Company Logo:** Upload transparent PNG, JPG, or SVG logos (stored in Supabase Storage) that render cleanly on dark-slate/teal invoice headers.
- **Account Control:** Edit business details, bank info, invoice prefixes, default terms, or permanently delete the account and all associated records from the *Danger Zone*.

### 2. Masters & Live Inventory
- **Dedicated Customer & Vendor Drawers:** Simplified, role-specific slide-over forms with GSTIN verification, billing address, E-Way Bill distance estimation, and customer shipping addresses.
- **Smart Product Catalog:**
  - Supports **Products**, **Services**, and **Additional Charges**.
  - **Two-way GST price calculator:** Type the base price or tax-inclusive price and the other updates automatically.
  - Built-in **HSN/SAC quick finder** and full unit support (`PCS`, `NOS`, `BOX`, `KG`, `GM`, `TON`, `LTR`, `MTR`, `FT`, `INCH`, `SQFT`, `SQM`, `BAG`, `SET`, `PAIR`, `DOZ`, `HRS`, `JOB`).
  - Real-time low-stock alerts on the Dashboard and Product list.

### 3. Atomic GST Invoicing (Purchase & Sales)
- **Transactional Stock Sync:** Postgres RPC functions (`create_purchase_invoice`, `create_sales_invoice`) write the invoice, line items, and stock movements in a single database transaction — **Purchase Invoices add stock** and **Sales Invoices deduct stock** (deleting an invoice automatically reverses its stock movement).
- **Automatic Tax Split:** Compares the business state with the **Place of Supply** to switch seamlessly between **Intra-State (`CGST + SGST`)** and **Inter-State (`IGST`)**.
- **Flexible Billing Controls:** Toggle `Rs` / `%` discounts, additional charges, automatic round-off, Indian numbering words (*Rupees and Paisa only*), and payment modes (`CASH`, `CREDIT`, `CHEQUE`, `ONLINE`) with live balance tracking.

### 4. Print-Ready A4 Tax Invoices & Batch Reports
- **Teal Blue Tax Invoice Template:** Geometric dark-slate & teal header with company logo, GSTIN, address, itemized GST table, per-slab tax summary (`SGST@%`, `CGST@%`, `IGST@%`), amount in Indian words, bank details, and authorized signatory.
- **One-Click PDF & Print:** High-DPI A4 PDF export via `html2pdf.js` plus native `@media print` A4 stylesheet.
- **Sales & Purchase Reports:** Filter by **Indian Financial Year (01 Apr – 31 Mar)** or **Custom Date Range** and export either a **GST Summary Register PDF** or a **Batch All-Invoices Multi-Page PDF**.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, React Router 6 |
| **Styling & Icons** | Custom CSS Design Tokens (`--teal: #0F8B8D`), Lucide React |
| **Backend & Auth** | Supabase (PostgreSQL, Row-Level Security, PL/pgSQL RPCs, Storage) |
| **PDF & Notifications** | `html2pdf.js` (on-demand code-split chunk), `react-hot-toast` |
| **Hosting** | Vercel (SPA rewrite configured via `vercel.json`) |

---

## Project Structure

```text
Biller/
├── public/
│   ├── favicon.svg                  # Brand icon mark
│   └── logo.svg                     # Full Biller wordmark
├── src/
│   ├── components/                  # Logo, Drawer, PartyDrawer, ProductDrawer
│   ├── context/AuthContext.jsx      # Session & business profile state
│   ├── invoice/InvoiceTemplate.jsx  # Teal Blue A4 Tax Invoice & Purchase Bill layout
│   ├── layouts/AppLayout.jsx        # Sidebar navigation & top bar
│   ├── lib/
│   │   ├── gst.js                   # Indian states, GSTIN validation, tax math & UOMs
│   │   ├── numberToWords.js         # Indian Lakh/Crore currency-to-words converter
│   │   └── supabase.js              # Supabase client initialization
│   ├── pages/                       # Login, CompanySetup, Dashboard, Parties, Products,
│   │                                # Purchase/Sales Invoices, InvoiceView, Reports
│   └── styles/index.css             # Design system & A4 print media rules
├── supabase/migrations/
│   ├── 001_init.sql                 # Full schema, RLS, stock RPCs, storage & account deletion
│   └── 002_delete_account.sql       # Standalone account-deletion RPC patch
├── vercel.json                      # SPA fallback rewrite for Vercel
└── vite.config.js                   # Vite config with vendor chunk splitting
```

---

## Getting Started Locally

### 1. Clone & Install
```bash
git clone https://github.com/theyuvankrish/Biller.git
cd Biller
npm install
```

### 2. Set Up Supabase
1. Create a new project on [Supabase](https://supabase.com/).
2. Open **SQL Editor → New Query**, paste the contents of [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql), and click **Run**.
3. *(Optional)* Under **Authentication → Providers → Email**, toggle **Confirm email** off for instant sign-up during onboarding.

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase project credentials:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
```

### 4. Run Development Server
```bash
npm run dev
```
Open **http://localhost:5173** in your browser.

---

## Deploying to Vercel

1. Import **`theyuvankrish/Biller`** on [Vercel](https://vercel.com/new).
2. Add the two environment variables under **Project Settings → Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Click **Deploy** — [`vercel.json`](./vercel.json) automatically handles client-side routing for all pages.

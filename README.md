# Biller — Minimal GST Billing & Inventory

A clean, fast GST billing & inventory management web application built with **React + Vite** and **Supabase**.

## Features
- Email & Password authentication with per-user Row-Level Security (RLS)
- Business onboarding with GSTIN validation, state auto-fill & company logo upload
- Customer, Vendor & Product/Inventory management (supports PCS, NOS, KG, TON, MTR, FT, INCH, SQFT, etc.)
- Purchase Invoices (automatically add stock) & Sales Invoices (automatically deduct stock)
- Automatic Intra-State (**CGST + SGST**) vs Inter-State (**IGST**) calculation
- Teal Blue A4 Tax Invoice **PDF download** & **Print**
- **Sales & Purchase Reports** by Indian Financial Year (Apr–Mar) or Custom Date Range, with batch multi-invoice PDF export

## Environment Variables (Vercel / Local `.env`)
Copy `.env.example` to `.env` locally, and add the same variables in **Vercel → Project Settings → Environment Variables**:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

## Database Setup
Run `supabase/migrations/001_init.sql` in your Supabase Dashboard → **SQL Editor**.

## Local Development
```bash
npm install
npm run dev
```

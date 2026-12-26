import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  FileText,
  ShoppingCart,
  Download,
  Files,
  Calendar,
  Eye,
  Printer,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDateDDMMYYYY, formatStateLabel, getLocalISODate, round2 } from '../lib/gst';
import InvoiceTemplate from '../invoice/InvoiceTemplate';

/**
 * Computes Indian Financial Year start year (April 1 -> March 31) for a given Date.
 * e.g. Dec 2026 => startYear 2026 => FY 2026-27 (2026-04-01 to 2027-03-31)
 */
function getIndianFYStartYear(d = new Date()) {
  const year = d.getFullYear();
  const month = d.getMonth(); // 0-indexed; Jan=0, Mar=2, Apr=3
  return month >= 3 ? year : year - 1;
}

function formatFYLabel(startYear) {
  const nextTwo = String(startYear + 1).slice(-2);
  return `FY ${startYear}-${nextTwo}`;
}

function getFYRange(startYear) {
  return {
    from: `${startYear}-04-01`,
    to: `${startYear + 1}-03-31`,
  };
}

export default function Reports({ reportType = 'sales' }) {
  const { user, company } = useAuth();
  const navigate = useNavigate();
  const isSales = reportType !== 'purchase';

  const currentFY = getIndianFYStartYear(new Date());
  const fyOptions = useMemo(() => {
    const years = [currentFY + 1, currentFY, currentFY - 1, currentFY - 2, currentFY - 3];
    return years.map((yr) => ({
      year: yr,
      label: `${formatFYLabel(yr)} (01 Apr ${yr} – 31 Mar ${yr + 1})`,
      ...getFYRange(yr),
    }));
  }, [currentFY]);

  const [filterMode, setFilterMode] = useState('fy'); // 'fy' | 'range'
  const [selectedFY, setSelectedFY] = useState(currentFY);

  // Default custom range: current month
  const now = new Date();
  const firstOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const todayStr = getLocalISODate(now);

  const [fromDate, setFromDate] = useState(firstOfMonth);
  const [toDate, setToDate] = useState(todayStr);

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Batch full-invoices PDF state
  const [batchDocs, setBatchDocs] = useState(null); // [{ invoice, items }]
  const [generatingAllPdf, setGeneratingAllPdf] = useState(false);
  const [downloadingSingleId, setDownloadingSingleId] = useState(null);
  const [generatingSummaryPdf, setGeneratingSummaryPdf] = useState(false);

  const batchContainerRef = useRef(null);
  const summarySheetRef = useRef(null);

  const activeRange = useMemo(() => {
    if (filterMode === 'fy') {
      const r = getFYRange(Number(selectedFY));
      return {
        from: r.from,
        to: r.to,
        label: `${formatFYLabel(Number(selectedFY))} (${formatDateDDMMYYYY(r.from)} to ${formatDateDDMMYYYY(r.to)})`,
        shortSlug: formatFYLabel(Number(selectedFY)).replace(/\s+/g, '-'),
      };
    }
    return {
      from: fromDate || '2000-01-01',
      to: toDate || '2099-12-31',
      label: `${formatDateDDMMYYYY(fromDate)} to ${formatDateDDMMYYYY(toDate)}`,
      shortSlug: `${fromDate || 'start'}_to_${toDate || 'end'}`,
    };
  }, [filterMode, selectedFY, fromDate, toDate]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function fetchReportInvoices() {
      setLoading(true);
      try {
        const table = isSales ? 'sales_invoices' : 'purchase_invoices';
        const { data, error } = await supabase
          .from(table)
          .select('*, party:parties(email)')
          .gte('invoice_date', activeRange.from)
          .lte('invoice_date', activeRange.to)
          .order('invoice_date', { ascending: true })
          .order('created_at', { ascending: true });

        if (error) throw error;
        if (!cancelled) setInvoices(data || []);
      } catch (err) {
        if (!cancelled) toast.error(err.message || 'Failed to load report data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchReportInvoices();
    return () => {
      cancelled = true;
    };
  }, [user, isSales, activeRange.from, activeRange.to]);

  const applyQuickPreset = (preset) => {
    const d = new Date();
    setFilterMode('range');
    if (preset === 'this_month') {
      const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
      setFromDate(start);
      setToDate(getLocalISODate(d));
    } else if (preset === 'last_month') {
      const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
      const prevEnd = new Date(d.getFullYear(), d.getMonth(), 0);
      const fmt = (dt) =>
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      setFromDate(fmt(prev));
      setToDate(fmt(prevEnd));
    } else if (preset === 'quarter') {
      const qStart = new Date(d.getFullYear(), d.getMonth() - 2, 1);
      const fmt = (dt) =>
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      setFromDate(fmt(qStart));
      setToDate(getLocalISODate(d));
    }
  };

  const totals = useMemo(() => {
    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let tax = 0;
    let grand = 0;
    let settled = 0;
    let balance = 0;

    invoices.forEach((inv) => {
      taxable = round2(taxable + (Number(inv.total_taxable) || 0));
      cgst = round2(cgst + (Number(inv.cgst_total) || 0));
      sgst = round2(sgst + (Number(inv.sgst_total) || 0));
      igst = round2(igst + (Number(inv.igst_total) || 0));
      tax = round2(tax + (Number(inv.total_tax) || 0));
      grand = round2(grand + (Number(inv.grand_total) || 0));
      settled = round2(
        settled + (Number(isSales ? inv.received_amount : inv.paid_amount) || 0)
      );
      balance = round2(balance + (Number(inv.balance_amount) || 0));
    });

    return { taxable, cgst, sgst, igst, tax, grand, settled, balance };
  }, [invoices, isSales]);

  // Download a single invoice / purchase bill independently as A4 PDF
  const handleDownloadSinglePDF = async (inv) => {
    setDownloadingSingleId(inv.id);
    try {
      const itemsTable = isSales ? 'sales_invoice_items' : 'purchase_invoice_items';
      const { data: docItems, error } = await supabase
        .from(itemsTable)
        .select('*')
        .eq('invoice_id', inv.id)
        .order('sr_no', { ascending: true });
      if (error) throw error;

      setBatchDocs([{ invoice: inv, items: docItems || [] }]);
      await new Promise((resolve) => setTimeout(resolve, 250));

      const container = batchContainerRef.current;
      if (!container) throw new Error('Could not prepare PDF.');

      const html2pdf = (await import('html2pdf.js')).default;
      const rawNo = isSales ? inv.invoice_no_full : inv.bill_no;
      const safeNo = (rawNo || '1').replace(/[^a-zA-Z0-9-_]/g, '_');
      const prefix = isSales ? 'Invoice' : 'Purchase-Bill';
      const opt = {
        margin: 0,
        filename: `${prefix}-${safeNo}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      };
      await html2pdf().set(opt).from(container).save();
      toast.success(`Downloaded ${prefix}-${safeNo}.pdf`);
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Failed to generate PDF.');
    } finally {
      setBatchDocs(null);
      setDownloadingSingleId(null);
    }
  };

  // 1) Download All Full Invoices in Date Range / Financial Year into a Single Multi-Page PDF
  const handleDownloadAllInvoicesPDF = async () => {
    if (invoices.length === 0) {
      toast.error('No invoices found in the selected period.');
      return;
    }

    setGeneratingAllPdf(true);
    try {
      const itemsTable = isSales ? 'sales_invoice_items' : 'purchase_invoice_items';
      const ids = invoices.map((i) => i.id);

      const { data: allItems, error } = await supabase
        .from(itemsTable)
        .select('*')
        .in('invoice_id', ids)
        .order('sr_no', { ascending: true });

      if (error) throw error;

      const byInvoice = new Map();
      (allItems || []).forEach((it) => {
        const arr = byInvoice.get(it.invoice_id) || [];
        arr.push(it);
        byInvoice.set(it.invoice_id, arr);
      });

      const compiled = invoices.map((inv) => ({
        invoice: inv,
        items: byInvoice.get(inv.id) || [],
      }));

      setBatchDocs(compiled);

      // Wait two animation frames + brief image load settle so React mounts all InvoiceTemplates
      await new Promise((resolve) => setTimeout(resolve, 350));

      const container = batchContainerRef.current;
      if (!container) throw new Error('Could not prepare PDF pages.');

      const html2pdf = (await import('html2pdf.js')).default;
      const prefix = isSales ? 'All-Sales-Invoices' : 'All-Purchase-Bills';
      const opt = {
        margin: 0,
        filename: `${prefix}-${activeRange.shortSlug}.pdf`,
        image: { type: 'jpeg', quality: 0.97 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], after: '.pdf-page-break' },
      };

      await html2pdf().set(opt).from(container).save();
      toast.success(`Exported ${compiled.length} invoice(s) to PDF!`);
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Failed to generate batch PDF.');
    } finally {
      setBatchDocs(null);
      setGeneratingAllPdf(false);
    }
  };

  // 2) Download GST Summary Register Table as A4 PDF
  const handleDownloadSummaryPDF = async () => {
    if (invoices.length === 0) {
      toast.error('No invoices found in the selected period.');
      return;
    }

    const el = summarySheetRef.current;
    if (!el) return;

    setGeneratingSummaryPdf(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const prefix = isSales ? 'Sales-Report' : 'Purchase-Report';
      const opt = {
        margin: [8, 8, 8, 8],
        filename: `${prefix}-${activeRange.shortSlug}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
      };
      await html2pdf().set(opt).from(el).save();
      toast.success('Summary report PDF downloaded!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to download summary PDF.');
    } finally {
      setGeneratingSummaryPdf(false);
    }
  };

  const companyAddress = [
    company?.address_line1,
    company?.address_line2,
    company?.city,
    company?.pincode,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div>
      {/* Header & Sub-Options Tabs (Sales Report vs Purchase Report) */}
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">
            <FileSpreadsheet size={22} color="var(--teal)" />
            <span>{isSales ? 'Sales Report' : 'Purchase Report'}</span>
          </h1>
          <p className="page-subtitle">
            Filter by Indian Financial Year or custom date range and export all invoices to PDF
          </p>
        </div>

        {/* Sub-option switcher tabs */}
        <div
          style={{
            display: 'inline-flex',
            background: '#FFFFFF',
            border: '1px solid var(--border-strong)',
            borderRadius: 10,
            padding: 4,
            gap: 4,
          }}
        >
          <button
            type="button"
            onClick={() => navigate('/reports/sales')}
            className={`btn btn-sm ${isSales ? 'btn-primary' : ''}`}
            style={
              !isSales
                ? { background: 'transparent', color: 'var(--ink-secondary)', border: 'none' }
                : undefined
            }
          >
            <FileText size={14} />
            Sales Report
          </button>
          <button
            type="button"
            onClick={() => navigate('/reports/purchases')}
            className={`btn btn-sm ${!isSales ? 'btn-primary' : ''}`}
            style={
              isSales
                ? { background: 'transparent', color: 'var(--ink-secondary)', border: 'none' }
                : undefined
            }
          >
            <ShoppingCart size={14} />
            Purchase Report
          </button>
        </div>
      </div>

      {/* Period Filter & PDF Export Controls */}
      <div className="card no-print" style={{ marginBottom: 18 }}>
        <div className="card-body" style={{ padding: '18px 22px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 18,
              flexWrap: 'wrap',
            }}
          >
            {/* Left: Period Mode + Inputs */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap' }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--muted)',
                    marginBottom: 6,
                  }}
                >
                  Filter By
                </label>
                <div className="unit-toggle" style={{ height: 37, alignItems: 'center' }}>
                  <button
                    type="button"
                    className={filterMode === 'fy' ? 'active' : ''}
                    style={{ padding: '6px 14px' }}
                    onClick={() => setFilterMode('fy')}
                  >
                    Financial Year
                  </button>
                  <button
                    type="button"
                    className={filterMode === 'range' ? 'active' : ''}
                    style={{ padding: '6px 14px' }}
                    onClick={() => setFilterMode('range')}
                  >
                    Date Range
                  </button>
                </div>
              </div>

              {filterMode === 'fy' ? (
                <div style={{ minWidth: 270 }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--muted)',
                      marginBottom: 6,
                    }}
                  >
                    Select Financial Year (Apr – Mar)
                  </label>
                  <select
                    className="select"
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(Number(e.target.value))}
                  >
                    {fyOptions.map((fy) => (
                      <option key={fy.year} value={fy.year}>
                        {fy.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: 12,
                        fontWeight: 600,
                        color: 'var(--muted)',
                        marginBottom: 6,
                      }}
                    >
                      From Date
                    </label>
                    <input
                      type="date"
                      className="input"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: 12,
                        fontWeight: 600,
                        color: 'var(--muted)',
                        marginBottom: 6,
                      }}
                    >
                      To Date
                    </label>
                    <input
                      type="date"
                      className="input"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 6, paddingBottom: 2 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => applyQuickPreset('this_month')}
                    >
                      This Month
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => applyQuickPreset('last_month')}
                    >
                      Last Month
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => applyQuickPreset('quarter')}
                    >
                      Last 3 Months
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Right: PDF Export Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={invoices.length === 0}
                onClick={() => window.print()}
              >
                <Printer size={15} />
                Print Report
              </button>

              <button
                type="button"
                className="btn btn-soft"
                disabled={invoices.length === 0 || generatingSummaryPdf}
                onClick={handleDownloadSummaryPDF}
              >
                <Download size={15} />
                {generatingSummaryPdf ? 'Exporting...' : 'Summary Report PDF'}
              </button>

              <button
                type="button"
                className="btn btn-primary"
                disabled={invoices.length === 0 || generatingAllPdf}
                onClick={handleDownloadAllInvoicesPDF}
              >
                <Files size={15} />
                {generatingAllPdf
                  ? `Generating ${invoices.length} Invoices...`
                  : `All Invoices PDF (${invoices.length})`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="kpi-grid no-print">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total {isSales ? 'Sales Invoices' : 'Purchase Bills'}</div>
            <div className="kpi-value">{invoices.length}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              <Calendar size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              {activeRange.label}
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Taxable Value</div>
            <div className="kpi-value">₹ {formatINR(totals.taxable)}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              Before GST
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total GST</div>
            <div className="kpi-value">₹ {formatINR(totals.tax)}</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
              CGST ₹{formatINR(totals.cgst)} · SGST ₹{formatINR(totals.sgst)}
              {totals.igst > 0 ? ` · IGST ₹${formatINR(totals.igst)}` : ''}
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Grand Total</div>
            <div className="kpi-value" style={{ color: 'var(--teal)' }}>
              ₹ {formatINR(totals.grand)}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
              {isSales ? 'Received' : 'Paid'}: ₹{formatINR(totals.settled)} · Due: ₹{formatINR(totals.balance)}
            </div>
          </div>
        </div>
      </div>

      {/* Printable & Exportable Summary Report Card */}
      <div className="card" ref={summarySheetRef} style={{ background: '#FFFFFF' }}>
        {/* Branded Report Banner (visible in Summary PDF & Print & Screen) */}
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '2px solid var(--teal)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 16,
            flexWrap: 'wrap',
            background: '#FAFCFC',
          }}
        >
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--ink)' }}>
              {company?.company_name}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
              {company?.gstin ? `GSTIN: ${company.gstin} · ` : ''}
              {companyAddress}
              {company?.state ? ` · ${formatStateLabel(company.state, company.state_code)}` : ''}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--teal)' }}>
              {isSales ? 'SALES GST REGISTER' : 'PURCHASE GST REGISTER'}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
              Period: <strong>{activeRange.label}</strong>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading report...</div>
        ) : invoices.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <FileSpreadsheet size={22} />
            </div>
            <h3 style={{ margin: '0 0 6px', color: 'var(--ink)', fontSize: 16 }}>
              No {isSales ? 'sales invoices' : 'purchase bills'} in this period
            </h3>
            <p style={{ margin: 0, fontSize: 13.5 }}>
              Try choosing another Financial Year or widening the custom date range.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table" style={{ fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Date</th>
                  <th>{isSales ? 'Invoice No.' : 'Bill No.'}</th>
                  <th>{isSales ? 'Customer Name' : 'Vendor Name'}</th>
                  <th>GSTIN</th>
                  <th style={{ textAlign: 'right' }}>Taxable</th>
                  <th style={{ textAlign: 'right' }}>CGST</th>
                  <th style={{ textAlign: 'right' }}>SGST</th>
                  <th style={{ textAlign: 'right' }}>IGST</th>
                  <th style={{ textAlign: 'right' }}>Grand Total</th>
                  <th style={{ textAlign: 'right' }}>{isSales ? 'Received' : 'Paid'}</th>
                  <th style={{ textAlign: 'right' }}>Balance</th>
                  <th className="no-print" style={{ textAlign: 'right' }}>PDF / View</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv, idx) => {
                  const party = isSales ? inv.customer_name : inv.vendor_name;
                  const gstin = isSales ? inv.customer_gstin : inv.vendor_gstin;
                  const docNo = isSales ? inv.invoice_no_full : inv.bill_no;
                  const paid = isSales ? inv.received_amount : inv.paid_amount;

                  return (
                    <tr key={inv.id}>
                      <td>{idx + 1}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateDDMMYYYY(inv.invoice_date)}</td>
                      <td style={{ fontWeight: 700, color: 'var(--teal)', whiteSpace: 'nowrap' }}>
                        {docNo}
                      </td>
                      <td style={{ fontWeight: 600 }}>{party}</td>
                      <td style={{ fontSize: 11.5, color: 'var(--muted)' }}>{gstin || '—'}</td>
                      <td style={{ textAlign: 'right' }}>₹ {formatINR(inv.total_taxable)}</td>
                      <td style={{ textAlign: 'right' }}>₹ {formatINR(inv.cgst_total)}</td>
                      <td style={{ textAlign: 'right' }}>₹ {formatINR(inv.sgst_total)}</td>
                      <td style={{ textAlign: 'right' }}>₹ {formatINR(inv.igst_total)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        ₹ {formatINR(inv.grand_total)}
                      </td>
                      <td style={{ textAlign: 'right' }}>₹ {formatINR(paid)}</td>
                      <td
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                          color: Number(inv.balance_amount) > 0 ? 'var(--warning)' : 'var(--success)',
                        }}
                      >
                        ₹ {formatINR(inv.balance_amount)}
                      </td>
                      <td className="no-print" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 5 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            title="Download PDF"
                            disabled={downloadingSingleId === inv.id || generatingAllPdf}
                            onClick={() => handleDownloadSinglePDF(inv)}
                          >
                            <Download size={13} />
                            {downloadingSingleId === inv.id ? '...' : 'PDF'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-soft btn-sm btn-icon"
                            title={isSales ? 'Open Sales Invoice' : 'Open Purchase Bill'}
                            onClick={() =>
                              navigate(isSales ? `/sales/${inv.id}` : `/purchases/${inv.id}`)
                            }
                          >
                            <Eye size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {/* Totals Footer Row */}
                <tr className="totals-highlight-row">
                  <td colSpan={5} style={{ textAlign: 'right', fontWeight: 700 }}>
                    TOTAL ({invoices.length} {isSales ? 'Invoices' : 'Bills'})
                  </td>
                  <td style={{ textAlign: 'right' }}>₹ {formatINR(totals.taxable)}</td>
                  <td style={{ textAlign: 'right' }}>₹ {formatINR(totals.cgst)}</td>
                  <td style={{ textAlign: 'right' }}>₹ {formatINR(totals.sgst)}</td>
                  <td style={{ textAlign: 'right' }}>₹ {formatINR(totals.igst)}</td>
                  <td style={{ textAlign: 'right' }}>₹ {formatINR(totals.grand)}</td>
                  <td style={{ textAlign: 'right' }}>₹ {formatINR(totals.settled)}</td>
                  <td style={{ textAlign: 'right' }}>₹ {formatINR(totals.balance)}</td>
                  <td className="no-print"></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Zero-height overflow wrapper so html2canvas captures full multi-page height cleanly */}
      {batchDocs && (
        <div
          aria-hidden="true"
          style={{
            height: 0,
            overflow: 'hidden',
            position: 'relative',
            width: '210mm',
          }}
        >
          <div ref={batchContainerRef} style={{ width: '210mm', background: '#FFFFFF' }}>
            {batchDocs.map((doc, idx) => (
              <div
                key={doc.invoice.id}
                className={idx < batchDocs.length - 1 ? 'pdf-page-break' : ''}
                style={
                  idx < batchDocs.length - 1
                    ? { pageBreakAfter: 'always', breakAfter: 'page' }
                    : undefined
                }
              >
                <InvoiceTemplate
                  company={company}
                  invoice={doc.invoice}
                  items={doc.items}
                  docType={isSales ? 'sales' : 'purchase'}
                  embedded
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingCart, Plus, Search, Eye, Download, Printer, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDateDDMMYYYY } from '../lib/gst';
import InvoiceTemplate from '../invoice/InvoiceTemplate';

export default function PurchaseInvoices() {
  const { user, company } = useAuth();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Single-bill direct PDF download state
  const [singleDoc, setSingleDoc] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const singleContainerRef = useRef(null);

  const loadInvoices = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('purchase_invoices')
        .select('*, party:parties(email)')
        .order('invoice_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      setInvoices(data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load purchase invoices.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleDownloadSinglePDF = async (inv) => {
    setDownloadingId(inv.id);
    try {
      const { data: billItems, error } = await supabase
        .from('purchase_invoice_items')
        .select('*')
        .eq('invoice_id', inv.id)
        .order('sr_no', { ascending: true });
      if (error) throw error;

      setSingleDoc({ invoice: inv, items: billItems || [] });
      await new Promise((resolve) => setTimeout(resolve, 250));

      const container = singleContainerRef.current;
      if (!container) throw new Error('Could not prepare PDF.');

      const html2pdf = (await import('html2pdf.js')).default;
      const safeNo = (inv.bill_no || '1').replace(/[^a-zA-Z0-9-_]/g, '_');
      const opt = {
        margin: 0,
        filename: `Purchase-Bill-${safeNo}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      };
      await html2pdf().set(opt).from(container).save();
      toast.success(`Downloaded Purchase-Bill-${safeNo}.pdf`);
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Failed to generate PDF.');
    } finally {
      setSingleDoc(null);
      setDownloadingId(null);
    }
  };

  const handleDelete = async (inv) => {
    if (
      !window.confirm(
        `Delete Purchase Bill "${inv.bill_no}" from ${inv.vendor_name}? Stock added by this bill will be reversed.`
      )
    ) {
      return;
    }
    try {
      const { error } = await supabase.rpc('delete_purchase_invoice', {
        p_invoice_id: inv.id,
      });
      if (error) throw error;
      toast.success('Purchase invoice deleted & stock reversed.');
      setInvoices((prev) => prev.filter((i) => i.id !== inv.id));
    } catch (err) {
      toast.error(err.message || 'Could not delete purchase invoice.');
    }
  };

  const filtered = invoices.filter((i) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      i.vendor_name?.toLowerCase().includes(q) ||
      i.bill_no?.toLowerCase().includes(q) ||
      i.vendor_gstin?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <ShoppingCart size={22} color="var(--teal)" />
            <span>Purchase Invoices</span>
          </h1>
          <p className="page-subtitle">
            Record vendor bills — purchased quantities are automatically added to your inventory
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate('/purchases/new')}
        >
          <Plus size={16} />
          Create Purchase Invoice
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              type="text"
              className="input"
              placeholder="Search by vendor or bill no..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Total <strong>{filtered.length}</strong> purchase bill(s)
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <ShoppingCart size={22} />
            </div>
            <h3 style={{ margin: '0 0 6px', color: 'var(--ink)', fontSize: 16 }}>
              No purchase invoices yet
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: 13.5 }}>
              Record a purchase invoice to automatically add bought items to product stock.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/purchases/new')}
            >
              <Plus size={15} />
              Create Purchase Invoice
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Bill No.</th>
                  <th>Vendor Name</th>
                  <th>Payment</th>
                  <th>Grand Total</th>
                  <th>Balance</th>
                  <th style={{ textAlign: 'right' }}>PDF / Print / Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id}>
                    <td>{formatDateDDMMYYYY(inv.invoice_date)}</td>
                    <td style={{ fontWeight: 700, color: 'var(--teal)' }}>{inv.bill_no}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{inv.vendor_name}</div>
                      {inv.vendor_gstin && (
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{inv.vendor_gstin}</div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-teal">{inv.payment_type}</span>
                    </td>
                    <td style={{ fontWeight: 700 }}>₹ {formatINR(inv.grand_total)}</td>
                    <td>
                      {Number(inv.balance_amount) > 0 ? (
                        <span className="badge badge-amber">
                          Due ₹ {formatINR(inv.balance_amount)}
                        </span>
                      ) : (
                        <span className="badge badge-green">Paid</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => navigate(`/purchases/${inv.id}`)}
                        >
                          <Eye size={13} />
                          View
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={downloadingId === inv.id}
                          onClick={() => handleDownloadSinglePDF(inv)}
                        >
                          <Download size={13} />
                          {downloadingId === inv.id ? '...' : 'PDF'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => navigate(`/purchases/${inv.id}?print=1`)}
                        >
                          <Printer size={13} />
                          Print
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm btn-icon"
                          onClick={() => handleDelete(inv)}
                          title="Delete & reverse stock"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {singleDoc && (
        <div
          aria-hidden="true"
          style={{ height: 0, overflow: 'hidden', position: 'relative', width: '210mm' }}
        >
          <div ref={singleContainerRef} style={{ width: '210mm', background: '#FFFFFF' }}>
            <InvoiceTemplate
              company={company}
              invoice={singleDoc.invoice}
              items={singleDoc.items}
              docType="purchase"
              embedded
            />
          </div>
        </div>
      )}
    </div>
  );
}

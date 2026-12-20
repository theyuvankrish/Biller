import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, Search, Eye, Printer, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDateDDMMYYYY } from '../lib/gst';

export default function SalesInvoices() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadInvoices = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('sales_invoices')
        .select('*')
        .order('invoice_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      setInvoices(data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load sales invoices.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleDelete = async (inv) => {
    if (
      !window.confirm(
        `Delete Sales Invoice "${inv.invoice_no_full}" for ${inv.customer_name}? Sold stock will be restored.`
      )
    ) {
      return;
    }
    try {
      const { error } = await supabase.rpc('delete_sales_invoice', {
        p_invoice_id: inv.id,
      });
      if (error) throw error;
      toast.success('Sales invoice deleted & stock restored.');
      setInvoices((prev) => prev.filter((i) => i.id !== inv.id));
    } catch (err) {
      toast.error(err.message || 'Could not delete sales invoice.');
    }
  };

  const filtered = invoices.filter((i) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      i.customer_name?.toLowerCase().includes(q) ||
      i.invoice_no_full?.toLowerCase().includes(q) ||
      i.customer_gstin?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <FileText size={22} color="var(--teal)" />
            <span>Sales Invoices</span>
          </h1>
          <p className="page-subtitle">
            Create GST Tax Invoices, automatically deduct stock, and download PDF or print
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate('/sales/new')}
        >
          <Plus size={16} />
          Create Sale Invoice
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              type="text"
              className="input"
              placeholder="Search by customer or invoice no..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Total <strong>{filtered.length}</strong> sales invoice(s)
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <FileText size={22} />
            </div>
            <h3 style={{ margin: '0 0 6px', color: 'var(--ink)', fontSize: 16 }}>
              No sales invoices yet
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: 13.5 }}>
              Create your first GST sales invoice and export it as a Teal Blue PDF or printout.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/sales/new')}
            >
              <Plus size={15} />
              Create Sale Invoice
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Invoice No.</th>
                  <th>Customer Name</th>
                  <th>Payment</th>
                  <th>Grand Total</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>PDF / Print / Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id}>
                    <td>{formatDateDDMMYYYY(inv.invoice_date)}</td>
                    <td style={{ fontWeight: 700, color: 'var(--teal)' }}>{inv.invoice_no_full}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{inv.customer_name}</div>
                      {inv.customer_gstin && (
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{inv.customer_gstin}</div>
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
                          onClick={() => navigate(`/sales/${inv.id}`)}
                        >
                          <Eye size={13} />
                          View & PDF
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => navigate(`/sales/${inv.id}?print=1`)}
                        >
                          <Printer size={13} />
                          Print
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm btn-icon"
                          onClick={() => handleDelete(inv)}
                          title="Delete & restore stock"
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
    </div>
  );
}

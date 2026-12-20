import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  ShoppingCart,
  Wallet,
  AlertTriangle,
  Users,
  Truck,
  Package,
  FileText,
  Eye,
  Plus,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDateDDMMYYYY, getLocalISODate } from '../lib/gst';

export default function Dashboard() {
  const { user, company } = useAuth();
  const navigate = useNavigate();

  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    async function load() {
      setLoading(true);
      const [sRes, pRes, prodRes] = await Promise.all([
        supabase
          .from('sales_invoices')
          .select('id, invoice_no_full, customer_name, invoice_date, grand_total, balance_amount, payment_type')
          .order('invoice_date', { ascending: false })
          .limit(200),
        supabase
          .from('purchase_invoices')
          .select('id, bill_no, vendor_name, invoice_date, grand_total, balance_amount')
          .order('invoice_date', { ascending: false })
          .limit(200),
        supabase
          .from('products')
          .select('id, name, item_type, uom, stock_qty, low_stock_alert, sell_price')
          .order('stock_qty', { ascending: true }),
      ]);
      setSales(sRes.data || []);
      setPurchases(pRes.data || []);
      setProducts(prodRes.data || []);
      setLoading(false);
    }
    load();
  }, [user]);

  const stats = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const todayStr = getLocalISODate(now);

    let todaySales = 0;
    let monthSales = 0;
    let receivables = 0;

    sales.forEach((s) => {
      const gt = Number(s.grand_total) || 0;
      if (s.invoice_date === todayStr) todaySales += gt;
      if ((s.invoice_date || '').startsWith(ym)) monthSales += gt;
      receivables += Number(s.balance_amount) || 0;
    });

    let monthPurchases = 0;
    purchases.forEach((p) => {
      if ((p.invoice_date || '').startsWith(ym)) {
        monthPurchases += Number(p.grand_total) || 0;
      }
    });

    const lowStockItems = products.filter(
      (p) => p.item_type === 'product' && Number(p.stock_qty) <= Number(p.low_stock_alert)
    );

    return {
      todaySales,
      monthSales,
      monthPurchases,
      receivables,
      lowStockItems,
    };
  }, [sales, purchases, products]);

  // Last 6 months Sales vs Purchases chart data
  const monthlyChart = useMemo(() => {
    const buckets = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-IN', { month: 'short' });
      buckets.push({ key, label, sales: 0, purchases: 0 });
    }
    sales.forEach((s) => {
      const key = (s.invoice_date || '').slice(0, 7);
      const b = buckets.find((x) => x.key === key);
      if (b) b.sales += Number(s.grand_total) || 0;
    });
    purchases.forEach((p) => {
      const key = (p.invoice_date || '').slice(0, 7);
      const b = buckets.find((x) => x.key === key);
      if (b) b.purchases += Number(p.grand_total) || 0;
    });
    const maxVal = Math.max(1, ...buckets.flatMap((b) => [b.sales, b.purchases]));
    return { buckets, maxVal };
  }, [sales, purchases]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {company?.full_name || company?.company_name}</h1>
          <p className="page-subtitle">
            Overview of sales, purchases, receivables, and live inventory for{' '}
            <strong>{company?.company_name}</strong>
          </p>
        </div>
      </div>

      {/* Quick Action Shortcuts */}
      <div
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 20,
        }}
      >
        <button type="button" className="btn btn-primary" onClick={() => navigate('/sales/new')}>
          <Plus size={15} />
          Sales Invoice
        </button>
        <button type="button" className="btn btn-soft" onClick={() => navigate('/purchases/new')}>
          <ShoppingCart size={15} />
          Purchase Invoice
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/customers')}>
          <Users size={15} />
          Add Customer
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/vendors')}>
          <Truck size={15} />
          Add Vendor
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/products')}>
          <Package size={15} />
          Add Product
        </button>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">This Month Sales</div>
            <div className="kpi-value">₹ {formatINR(stats.monthSales)}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              Today: ₹ {formatINR(stats.todaySales)}
            </div>
          </div>
          <div className="kpi-icon">
            <TrendingUp size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">This Month Purchases</div>
            <div className="kpi-value">₹ {formatINR(stats.monthPurchases)}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              {purchases.length} total bill(s)
            </div>
          </div>
          <div className="kpi-icon">
            <ShoppingCart size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Receivables (Unpaid)</div>
            <div className="kpi-value">₹ {formatINR(stats.receivables)}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              From credit sales
            </div>
          </div>
          <div className="kpi-icon">
            <Wallet size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Low Stock Items</div>
            <div className="kpi-value">{stats.lowStockItems.length}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              Out of {products.length} item(s)
            </div>
          </div>
          <div
            className="kpi-icon"
            style={
              stats.lowStockItems.length > 0
                ? { background: 'var(--warning-bg)', color: 'var(--warning)' }
                : undefined
            }
          >
            <AlertTriangle size={20} />
          </div>
        </div>
      </div>

      {/* 6-Month Bar Chart + Low Stock Panel */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 18,
          marginBottom: 20,
        }}
      >
        {/* 6-Month Sales vs Purchases Chart */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Sales vs Purchases (Last 6 Months)</h2>
            <div style={{ display: 'flex', gap: 14, fontSize: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: 'var(--teal)',
                    display: 'inline-block',
                  }}
                />
                Sales
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: '#94A3B8',
                    display: 'inline-block',
                  }}
                />
                Purchases
              </span>
            </div>
          </div>
          <div className="card-body">
            <div
              style={{
                height: 185,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-around',
                gap: 12,
                paddingTop: 14,
                borderBottom: '1px solid var(--border)',
              }}
            >
              {monthlyChart.buckets.map((b) => {
                const sHeight = Math.round((b.sales / monthlyChart.maxVal) * 140);
                const pHeight = Math.round((b.purchases / monthlyChart.maxVal) * 140);
                return (
                  <div
                    key={b.key}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      flex: 1,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 145 }}>
                      <div
                        title={`Sales: ₹ ${formatINR(b.sales)}`}
                        style={{
                          width: 16,
                          height: Math.max(4, sHeight),
                          background: 'var(--teal)',
                          borderRadius: '4px 4px 0 0',
                          transition: 'height 0.25s',
                        }}
                      />
                      <div
                        title={`Purchases: ₹ ${formatINR(b.purchases)}`}
                        style={{
                          width: 16,
                          height: Math.max(4, pHeight),
                          background: '#CBD5E1',
                          borderRadius: '4px 4px 0 0',
                          transition: 'height 0.25s',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-around',
                marginTop: 8,
                fontSize: 12,
                color: 'var(--muted)',
                fontWeight: 600,
              }}
            >
              {monthlyChart.buckets.map((b) => (
                <span key={b.key}>{b.label}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Low Stock Alert Card */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Inventory Stock Alerts</h2>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => navigate('/purchases/new')}
            >
              Restock via Purchase
            </button>
          </div>
          {loading ? (
            <div className="empty-state">Loading...</div>
          ) : stats.lowStockItems.length === 0 ? (
            <div className="empty-state" style={{ padding: '36px 20px' }}>
              All products are sufficiently stocked.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Available</th>
                    <th>Alert Level</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.lowStockItems.slice(0, 5).map((item) => (
                    <tr key={item.id}>
                      <td style={{ fontWeight: 600 }}>{item.name}</td>
                      <td>
                        <span className={`badge ${Number(item.stock_qty) <= 0 ? 'badge-red' : 'badge-amber'}`}>
                          {Number(item.stock_qty)} {item.uom}
                        </span>
                      </td>
                      <td style={{ color: 'var(--muted)' }}>
                        ≤ {Number(item.low_stock_alert)} {item.uom}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Recent Sales Invoices */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <FileText size={17} color="var(--teal)" />
            <span>Recent Sales Invoices</span>
          </h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/sales')}>
            View All
          </button>
        </div>

        {loading ? (
          <div className="empty-state">Loading...</div>
        ) : sales.length === 0 ? (
          <div className="empty-state" style={{ padding: '36px 20px' }}>
            No sales invoices created yet. Click <strong>Sales Invoice</strong> above to create one!
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice No.</th>
                  <th>Date</th>
                  <th>Customer Name</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Invoice PDF</th>
                </tr>
              </thead>
              <tbody>
                {sales.slice(0, 6).map((inv) => (
                  <tr key={inv.id}>
                    <td style={{ fontWeight: 700, color: 'var(--teal)' }}>{inv.invoice_no_full}</td>
                    <td>{formatDateDDMMYYYY(inv.invoice_date)}</td>
                    <td style={{ fontWeight: 600 }}>{inv.customer_name}</td>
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
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => navigate(`/sales/${inv.id}`)}
                      >
                        <Eye size={13} />
                        Open / PDF
                      </button>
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

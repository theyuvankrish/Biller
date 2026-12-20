import React, { useCallback, useEffect, useState } from 'react';
import { Package, Plus, Search, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../lib/gst';
import ProductDrawer from '../components/ProductDrawer';

export default function Products() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const loadProducts = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setProducts(data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleDelete = async (prod) => {
    if (!window.confirm(`Delete "${prod.name}"?`)) return;
    try {
      const { error } = await supabase.from('products').delete().eq('id', prod.id);
      if (error) throw error;
      toast.success('Product deleted.');
      setProducts((prev) => prev.filter((p) => p.id !== prod.id));
    } catch (err) {
      toast.error(err.message || 'Could not delete product.');
    }
  };

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name?.toLowerCase().includes(q) ||
      p.hsn_sac?.toLowerCase().includes(q) ||
      p.barcode?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Package size={22} color="var(--teal)" />
            <span>Products & Inventory</span>
          </h1>
          <p className="page-subtitle">
            Stock automatically increases on Purchase Invoices and decreases on Sales Invoices
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingProduct(null);
            setDrawerOpen(true);
          }}
        >
          <Plus size={16} />
          Add Product
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              type="text"
              className="input"
              placeholder="Search by name, HSN/SAC or barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Total <strong>{filtered.length}</strong> item(s)
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Package size={22} />
            </div>
            <h3 style={{ margin: '0 0 6px', color: 'var(--ink)', fontSize: 16 }}>
              No products or services yet
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: 13.5 }}>
              Add your products once and pick them instantly when billing.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingProduct(null);
                setDrawerOpen(true);
              }}
            >
              <Plus size={15} />
              Add Product
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>HSN / SAC</th>
                  <th>GST %</th>
                  <th>Purchase Price</th>
                  <th>Sell Price</th>
                  <th>In Stock</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const stock = Number(p.stock_qty) || 0;
                  const low = Number(p.low_stock_alert) || 0;
                  const isLow = p.item_type === 'product' && stock <= low;
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', textTransform: 'capitalize' }}>
                          {p.item_type.replace('_', ' ')} {p.note ? `· ${p.note}` : ''}
                        </div>
                      </td>
                      <td>{p.hsn_sac || '—'}</td>
                      <td>
                        <span className="badge badge-teal">{Number(p.tax_rate)}%</span>
                      </td>
                      <td>₹ {formatINR(p.purchase_price)}</td>
                      <td style={{ fontWeight: 600 }}>₹ {formatINR(p.sell_price)}</td>
                      <td>
                        {p.item_type === 'product' ? (
                          <span className={`badge ${stock <= 0 ? 'badge-red' : isLow ? 'badge-amber' : 'badge-green'}`}>
                            {stock} {p.uom}
                          </span>
                        ) : (
                          <span className="badge badge-gray">N/A</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditingProduct(p);
                              setDrawerOpen(true);
                            }}
                          >
                            <Pencil size={13} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm btn-icon"
                            onClick={() => handleDelete(p)}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProductDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        editingProduct={editingProduct}
        onSaved={loadProducts}
      />
    </div>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import { Users, Truck, Plus, Search, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import PartyDrawer from '../components/PartyDrawer';

export default function Parties({ partyType = 'customer' }) {
  const { user } = useAuth();
  const isCustomer = partyType === 'customer';
  const [parties, setParties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingParty, setEditingParty] = useState(null);

  const loadParties = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const types = isCustomer ? ['customer', 'both'] : ['vendor', 'both'];
      const { data, error } = await supabase
        .from('parties')
        .select('*')
        .in('company_type', types)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setParties(data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load records.');
    } finally {
      setLoading(false);
    }
  }, [user, isCustomer]);

  useEffect(() => {
    loadParties();
  }, [loadParties]);

  const handleDelete = async (party) => {
    if (!window.confirm(`Delete "${party.company_name}"?`)) return;
    try {
      const { error } = await supabase.from('parties').delete().eq('id', party.id);
      if (error) throw error;
      toast.success('Deleted.');
      setParties((prev) => prev.filter((p) => p.id !== party.id));
    } catch (err) {
      toast.error(err.message || 'Could not delete.');
    }
  };

  const filtered = parties.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.company_name?.toLowerCase().includes(q) ||
      p.contact_person?.toLowerCase().includes(q) ||
      p.phone?.toLowerCase().includes(q) ||
      p.gstin?.toLowerCase().includes(q) ||
      p.city?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {isCustomer ? <Users size={22} color="var(--teal)" /> : <Truck size={22} color="var(--teal)" />}
            <span>{isCustomer ? 'Customers' : 'Vendors'}</span>
          </h1>
          <p className="page-subtitle">
            {isCustomer
              ? 'Manage your customers and billing addresses for sales invoices'
              : 'Manage your suppliers and vendors for purchase invoices'}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingParty(null);
            setDrawerOpen(true);
          }}
        >
          <Plus size={16} />
          {isCustomer ? 'Add Customer' : 'Add Vendor'}
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              type="text"
              className="input"
              placeholder={`Search ${isCustomer ? 'customers' : 'vendors'}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Showing <strong>{filtered.length}</strong> {isCustomer ? 'customer(s)' : 'vendor(s)'}
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              {isCustomer ? <Users size={22} /> : <Truck size={22} />}
            </div>
            <h3 style={{ margin: '0 0 6px', color: 'var(--ink)', fontSize: 16 }}>
              No {isCustomer ? 'customers' : 'vendors'} yet
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: 13.5 }}>
              Add your first {isCustomer ? 'customer' : 'vendor'} to start creating GST invoices.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingParty(null);
                setDrawerOpen(true);
              }}
            >
              <Plus size={15} />
              {isCustomer ? 'Add Customer' : 'Add Vendor'}
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{isCustomer ? 'Customer Name' : 'Vendor Name'}</th>
                  <th>Contact</th>
                  <th>GSTIN / Type</th>
                  <th>City & State</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.company_name}</div>
                      {p.company_type === 'both' && (
                        <span className="badge badge-teal" style={{ marginTop: 3 }}>
                          Customer & Vendor
                        </span>
                      )}
                    </td>
                    <td>
                      <div>{p.contact_person || '—'}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{p.phone || p.email || ''}</div>
                    </td>
                    <td>
                      {p.gstin ? (
                        <span className="badge badge-teal">{p.gstin}</span>
                      ) : (
                        <span className="badge badge-gray">{p.registration_type || 'Unregistered'}</span>
                      )}
                    </td>
                    <td>
                      <div>{p.city}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{p.state}</div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingParty(p);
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PartyDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        defaultType={partyType}
        editingParty={editingParty}
        onSaved={loadParties}
      />
    </div>
  );
}

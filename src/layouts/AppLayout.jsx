import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Truck,
  Package,
  ShoppingCart,
  FileText,
  FileSpreadsheet,
  ChevronDown,
  ChevronRight,
  Building2,
  LogOut,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';

export default function AppLayout() {
  const { company, user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isReportsRoute = location.pathname.startsWith('/reports');
  const [reportsOpen, setReportsOpen] = useState(isReportsRoute);

  useEffect(() => {
    if (isReportsRoute) setReportsOpen(true);
  }, [isReportsRoute]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Logo size={34} />
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Overview</div>
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>

          <div className="sidebar-section-label">Masters & Inventory</div>
          <NavLink
            to="/customers"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Users size={18} />
            <span>Add Customer</span>
          </NavLink>

          <NavLink
            to="/vendors"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Truck size={18} />
            <span>Add Vendor</span>
          </NavLink>

          <NavLink
            to="/products"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Package size={18} />
            <span>Add Product</span>
          </NavLink>

          <div className="sidebar-section-label">Billing</div>
          <NavLink
            to="/purchases"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <ShoppingCart size={18} />
            <span>Purchase Invoice</span>
          </NavLink>

          <NavLink
            to="/sales"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <FileText size={18} />
            <span>Sales Invoice</span>
          </NavLink>

          <div className="sidebar-section-label">Reports</div>
          <button
            type="button"
            className={`nav-item ${isReportsRoute ? 'active' : ''}`}
            style={{ justifyContent: 'space-between' }}
            onClick={() => {
              if (!isReportsRoute) {
                setReportsOpen(true);
                navigate('/reports/sales');
              } else {
                setReportsOpen((v) => !v);
              }
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 11 }}>
              <FileSpreadsheet size={18} />
              <span>Reports</span>
            </span>
            {reportsOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>

          {reportsOpen && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
                paddingLeft: 18,
                marginLeft: 12,
                borderLeft: '2px solid var(--teal-light)',
              }}
            >
              <NavLink
                to="/reports/sales"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                style={{ padding: '8px 11px', fontSize: 13 }}
              >
                <span>Sales Report</span>
              </NavLink>
              <NavLink
                to="/reports/purchases"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                style={{ padding: '8px 11px', fontSize: 13 }}
              >
                <span>Purchase Report</span>
              </NavLink>
            </div>
          )}

          <div className="sidebar-section-label">Settings</div>
          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Building2 size={18} />
            <span>Business Profile</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            {company?.logo_url ? (
              <img
                src={company.logo_url}
                alt="Logo"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  objectFit: 'contain',
                  border: '1px solid var(--border)',
                  background: '#1B2832',
                  padding: 4,
                }}
              />
            ) : (
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  background: 'var(--teal-light)',
                  color: 'var(--teal)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                }}
              >
                {(company?.company_name || 'B')[0].toUpperCase()}
              </div>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 13,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {company?.company_name || 'My Business'}
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  color: 'var(--muted)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {user?.email}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={signOut}
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>
              {company?.company_name}
            </span>
            {company?.gstin && (
              <span className="badge badge-teal">GSTIN: {company.gstin}</span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => navigate('/purchases/new')}
            >
              <Plus size={14} />
              New Purchase
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate('/sales/new')}
            >
              <Plus size={14} />
              New Sales Invoice
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

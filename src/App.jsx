import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';
import Login from './pages/Login';
import CompanySetup from './pages/CompanySetup';
import Dashboard from './pages/Dashboard';
import Parties from './pages/Parties';
import Products from './pages/Products';
import PurchaseInvoices from './pages/PurchaseInvoices';
import PurchaseInvoiceForm from './pages/PurchaseInvoiceForm';
import SalesInvoices from './pages/SalesInvoices';
import SalesInvoiceForm from './pages/SalesInvoiceForm';
import InvoiceView from './pages/InvoiceView';
import Reports from './pages/Reports';

function FullScreenLoader() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--teal)',
        fontWeight: 600,
      }}
    >
      Loading Biller...
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, loading, company, companyLoading } = useAuth();
  if (loading || (companyLoading && !company)) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireCompany({ children }) {
  const { user, company, loading, companyLoading } = useAuth();
  if (loading || (companyLoading && !company)) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (!company) return <Navigate to="/setup" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3200,
            style: {
              fontSize: '13.5px',
              fontWeight: 500,
              borderRadius: '10px',
            },
          }}
        />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/setup"
            element={
              <RequireAuth>
                <CompanySetup />
              </RequireAuth>
            }
          />

          <Route
            element={
              <RequireCompany>
                <AppLayout />
              </RequireCompany>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/customers" element={<Parties key="customer" partyType="customer" />} />
            <Route path="/vendors" element={<Parties key="vendor" partyType="vendor" />} />
            <Route path="/products" element={<Products />} />
            <Route path="/purchases" element={<PurchaseInvoices />} />
            <Route path="/purchases/new" element={<PurchaseInvoiceForm />} />
            <Route
              path="/purchases/:id"
              element={<InvoiceView key="purchase-view" docType="purchase" />}
            />
            <Route path="/sales" element={<SalesInvoices />} />
            <Route path="/sales/new" element={<SalesInvoiceForm />} />
            <Route
              path="/sales/:id"
              element={<InvoiceView key="sales-view" docType="sales" />}
            />
            <Route path="/reports" element={<Navigate to="/reports/sales" replace />} />
            <Route path="/reports/sales" element={<Reports key="sales-report" reportType="sales" />} />
            <Route
              path="/reports/purchases"
              element={<Reports key="purchase-report" reportType="purchase" />}
            />
            <Route path="/settings" element={<CompanySetup isSettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

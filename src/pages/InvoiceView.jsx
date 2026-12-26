import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, Printer, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import InvoiceTemplate from '../invoice/InvoiceTemplate';

export default function InvoiceView({ docType = 'sales' }) {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { company } = useAuth();

  const isPurchase = docType === 'purchase';
  const listRoute = isPurchase ? '/purchases' : '/sales';
  const newRoute = isPurchase ? '/purchases/new' : '/sales/new';

  const [invoice, setInvoice] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const headerTable = isPurchase ? 'purchase_invoices' : 'sales_invoices';
        const itemsTable = isPurchase ? 'purchase_invoice_items' : 'sales_invoice_items';

        const [invRes, itemsRes] = await Promise.all([
          supabase.from(headerTable).select('*, party:parties(email)').eq('id', id).single(),
          supabase
            .from(itemsTable)
            .select('*')
            .eq('invoice_id', id)
            .order('sr_no', { ascending: true }),
        ]);
        if (invRes.error) throw invRes.error;
        if (itemsRes.error) throw itemsRes.error;
        setInvoice(invRes.data);
        setItems(itemsRes.data || []);
      } catch (err) {
        toast.error(err.message || 'Could not load invoice.');
        navigate(listRoute);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, isPurchase, listRoute, navigate]);

  useEffect(() => {
    if (!loading && invoice && searchParams.get('print') === '1') {
      const timer = setTimeout(() => {
        window.print();
        setSearchParams({}, { replace: true });
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [loading, invoice, searchParams, setSearchParams]);

  const handleDownloadPDF = async () => {
    const element = document.getElementById('invoice-a4-sheet');
    if (!element) return;
    setDownloading(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const rawNo = isPurchase ? invoice?.bill_no : invoice?.invoice_no_full;
      const safeNo = (rawNo || '1').replace(/[^a-zA-Z0-9-_]/g, '_');
      const prefix = isPurchase ? 'Purchase-Bill' : 'Invoice';
      const opt = {
        margin: 0,
        filename: `${prefix}-${safeNo}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      };
      await html2pdf().set(opt).from(element).save();
      toast.success('PDF downloaded!');
    } catch (err) {
      console.error(err);
      toast.error('PDF generation failed — you can also click Print → Save as PDF.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return <div className="empty-state">Loading invoice preview...</div>;
  }

  if (!invoice) return null;

  const docNo = isPurchase ? invoice.bill_no : invoice.invoice_no_full;
  const partyName = isPurchase ? invoice.vendor_name : invoice.customer_name;

  return (
    <div>
      <div className="page-header no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate(listRoute)}
          >
            <ArrowLeft size={15} />
            Back
          </button>
          <div>
            <h1 className="page-title" style={{ fontSize: 18 }}>
              {isPurchase ? 'Purchase Bill' : 'Invoice'} #{docNo} — {partyName}
            </h1>
            <p className="page-subtitle">Ready to download as A4 PDF or print</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => navigate(newRoute)}
          >
            <Plus size={15} />
            {isPurchase ? 'Create Another Purchase' : 'Create Another Invoice'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => window.print()}
          >
            <Printer size={15} />
            {isPurchase ? 'Print Bill' : 'Print Invoice'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleDownloadPDF}
            disabled={downloading}
          >
            <Download size={15} />
            {downloading ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      <div style={{ overflowX: 'auto', paddingBottom: 24 }}>
        <InvoiceTemplate
          company={company}
          invoice={invoice}
          items={items}
          docType={isPurchase ? 'purchase' : 'sales'}
        />
      </div>
    </div>
  );
}

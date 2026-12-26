import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Plus,
  Trash2,
  ArrowLeft,
  Save,
  Printer,
  UserPlus,
  PackagePlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import {
  INDIAN_STATES,
  GST_RATES,
  UOM_OPTIONS,
  calculateInvoiceTotals,
  computeNextRunningNumber,
  formatINR,
  getLocalISODate,
} from '../lib/gst';
import { amountToIndianWords } from '../lib/numberToWords';
import PartyDrawer from '../components/PartyDrawer';
import ProductDrawer from '../components/ProductDrawer';

const EMPTY_ROW = () => ({
  key: crypto.randomUUID(),
  product_id: '',
  item_type: 'product',
  product_name: '',
  item_note: '',
  hsn_sac: '',
  qty: 1,
  uom: 'PCS',
  price: 0,
  discount: 0,
  tax_rate: 18,
  available_stock: null,
});

export default function PurchaseInvoiceForm() {
  const { user, company } = useAuth();
  const navigate = useNavigate();

  const today = getLocalISODate(new Date());
  const defaultDue = getLocalISODate(new Date(Date.now() + 15 * 86400000));

  const [vendors, setVendors] = useState([]);
  const [products, setProducts] = useState([]);

  // Vendor details
  const [vendorId, setVendorId] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [vendorAddress, setVendorAddress] = useState('');
  const [vendorContact, setVendorContact] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorGstin, setVendorGstin] = useState('');
  const [reverseCharge, setReverseCharge] = useState('No');
  const [placeOfSupply, setPlaceOfSupply] = useState(company?.state || '');

  // Bill details (automatic running number)
  const [billPrefix, setBillPrefix] = useState('PUR-');
  const [billNumber, setBillNumber] = useState(1);
  const [invoiceDate, setInvoiceDate] = useState(today);
  const [dueDate, setDueDate] = useState(defaultDue);

  // Items & Totals
  const [discountMode, setDiscountMode] = useState('%');
  const [items, setItems] = useState([EMPTY_ROW()]);
  const [showAddCharge, setShowAddCharge] = useState(false);
  const [additionalChargeLabel, setAdditionalChargeLabel] = useState('Transport / Freight');
  const [additionalCharge, setAdditionalCharge] = useState('');
  const [roundOffEnabled, setRoundOffEnabled] = useState(true);

  // Payment & Notes
  const [paymentType, setPaymentType] = useState('CREDIT');
  const [paidAmount, setPaidAmount] = useState(0);
  const [paidManuallyEdited, setPaidManuallyEdited] = useState(false);
  const [termsTitle, setTermsTitle] = useState('Terms and Conditions');
  const [termsDetail, setTermsDetail] = useState(company?.terms_detail || '');
  const [remarks, setRemarks] = useState('');

  // Quick add drawers
  const [vendorDrawerOpen, setVendorDrawerOpen] = useState(false);
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    async function loadMasters() {
      const [vRes, pRes, purRes] = await Promise.all([
        supabase
          .from('parties')
          .select('*')
          .in('company_type', ['vendor', 'both'])
          .order('company_name'),
        supabase.from('products').select('*').order('name'),
        supabase.from('purchase_invoices').select('bill_no'),
      ]);
      if (vRes.data) setVendors(vRes.data);
      if (pRes.data) setProducts(pRes.data);
      if (purRes.data) {
        const nextRunning = computeNextRunningNumber(
          purRes.data.map((r) => r.bill_no)
        );
        setBillNumber(nextRunning);
      }
    }
    loadMasters();
  }, [user]);

  useEffect(() => {
    if (company?.state && !placeOfSupply) {
      setPlaceOfSupply(company.state);
    }
  }, [company, placeOfSupply]);

  const handleSelectVendor = (id) => {
    setVendorId(id);
    const v = vendors.find((x) => x.id === id);
    if (!v) return;
    setVendorName(v.company_name);
    const addr = [v.billing_address1, v.billing_address2, v.city, v.state, v.pincode]
      .filter(Boolean)
      .join(', ');
    setVendorAddress(addr);
    setVendorContact(v.contact_person || '');
    setVendorPhone(v.phone || '');
    setVendorGstin(v.gstin || v.pan || '');
    if (v.state) setPlaceOfSupply(v.state);
  };

  const applyProductToRow = (row, prod) => {
    const rawDisc = Number(prod.purchase_discount) || 0;
    const prodDiscIsPct = prod.purchase_discount_type === 'Percent';
    const priceNum = Number(prod.purchase_price) || 0;
    let mappedDiscount = 0;
    if (rawDisc > 0) {
      if (discountMode === '%' && prodDiscIsPct) mappedDiscount = rawDisc;
      else if (discountMode === 'Rs' && !prodDiscIsPct) mappedDiscount = rawDisc;
      else if (discountMode === '%' && !prodDiscIsPct && priceNum > 0) {
        mappedDiscount = Number(((rawDisc / priceNum) * 100).toFixed(2));
      } else if (discountMode === 'Rs' && prodDiscIsPct) {
        mappedDiscount = Number(((priceNum * rawDisc) / 100).toFixed(2));
      }
    }
    return {
      ...row,
      product_id: prod.id,
      item_type: prod.item_type || 'product',
      product_name: prod.name,
      item_note: prod.note || '',
      hsn_sac: prod.hsn_sac || '',
      uom: prod.uom || 'PCS',
      price: priceNum,
      discount: mappedDiscount,
      tax_rate: Number(prod.tax_rate) || 0,
      available_stock: prod.item_type === 'product' ? Number(prod.stock_qty) || 0 : null,
    };
  };

  const handleProductPick = (index, prodId) => {
    const prod = products.find((p) => p.id === prodId);
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (!prod) {
          return { ...row, product_id: '', available_stock: null };
        }
        return applyProductToRow(row, prod);
      })
    );
  };

  const updateRow = (index, key, val) => {
    setItems((prev) => prev.map((r, i) => (i === index ? { ...r, [key]: val } : r)));
  };

  const addRow = () => setItems((prev) => [...prev, EMPTY_ROW()]);

  const removeRow = (index) => {
    if (items.length === 1) {
      setItems([EMPTY_ROW()]);
      return;
    }
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const calc = useMemo(
    () =>
      calculateInvoiceTotals({
        items,
        companyState: company?.state,
        placeOfSupply,
        discountMode,
        additionalCharge: showAddCharge ? additionalCharge : 0,
        roundOffEnabled,
      }),
    [items, company?.state, placeOfSupply, discountMode, showAddCharge, additionalCharge, roundOffEnabled]
  );

  useEffect(() => {
    if (paidManuallyEdited) return;
    if (paymentType === 'CREDIT') {
      setPaidAmount(0);
    } else {
      setPaidAmount(calc.grandTotal);
    }
  }, [paymentType, calc.grandTotal, paidManuallyEdited]);

  const balanceAmount = Math.max(0, Number((calc.grandTotal - (Number(paidAmount) || 0)).toFixed(2)));

  const savePurchase = async (andPrint = false) => {
    if (!vendorName.trim()) {
      toast.error('Please select or enter Vendor M/S name.');
      return;
    }
    if (!billNumber || Number(billNumber) < 1) {
      toast.error('Please enter a valid Purchase Bill No.');
      return;
    }
    if (!placeOfSupply) {
      toast.error('Please select Place of Supply.');
      return;
    }

    const validItems = calc.items.filter((it) => it.product_name.trim() && it.qty > 0);
    if (validItems.length === 0) {
      toast.error('Please add at least one product item with quantity > 0.');
      return;
    }

    setSaving(true);
    try {
      const billNumInt = Math.floor(Number(billNumber));
      const fullBillNo = `${billPrefix || ''}${billNumInt}`;

      const header = {
        vendor_id: vendorId || '',
        vendor_name: vendorName.trim(),
        vendor_contact: vendorContact.trim(),
        vendor_phone: vendorPhone.trim(),
        vendor_gstin: vendorGstin.trim(),
        vendor_address: vendorAddress.trim(),
        place_of_supply: placeOfSupply,
        reverse_charge: reverseCharge,
        bill_no: fullBillNo,
        invoice_date: invoiceDate,
        due_date: dueDate || '',
        discount_mode: discountMode,
        additional_charge_label: additionalChargeLabel.trim() || 'Additional Charge',
        additional_charge: calc.additionalCharge,
        subtotal: calc.subtotal,
        total_discount: calc.totalDiscount,
        total_taxable: calc.totalTaxable,
        cgst_total: calc.cgstTotal,
        sgst_total: calc.sgstTotal,
        igst_total: calc.igstTotal,
        total_tax: calc.totalTax,
        round_off_enabled: roundOffEnabled,
        round_off: calc.roundOff,
        grand_total: calc.grandTotal,
        payment_type: paymentType,
        paid_amount: Number(paidAmount) || 0,
        balance_amount: balanceAmount,
        terms_title: termsTitle,
        terms_detail: termsDetail,
        remarks,
      };

      const { data: createdId, error } = await supabase.rpc('create_purchase_invoice', {
        p_header: header,
        p_items: validItems,
      });
      if (error) throw error;

      toast.success(`Purchase invoice ${fullBillNo} saved! Items added to inventory.`);
      if (createdId) {
        navigate(andPrint ? `/purchases/${createdId}?print=1` : `/purchases/${createdId}`);
      } else {
        navigate('/purchases');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save purchase invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <form
      onSubmit={(e) => {
        e.preventDefault();
        savePurchase(false);
      }}
    >
      <div className="page-header">
        <h1 className="page-title">
          <ShoppingCart size={21} color="var(--teal)" />
          <span>Create Purchase Invoice</span>
        </h1>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => navigate('/purchases')}
        >
          <ArrowLeft size={15} />
          All Purchases
        </button>
      </div>

      {/* Top Two Cards */}
      <div className="invoice-top-grid">
        {/* Vendor Info Card */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Vendor Information</h2>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setVendorDrawerOpen(true)}
            >
              <UserPlus size={14} />
              New Vendor
            </button>
          </div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-row-label">
                Select Vendor
              </div>
              <select
                className="select"
                value={vendorId}
                onChange={(e) => handleSelectVendor(e.target.value)}
              >
                <option value="">-- Choose saved vendor or type below --</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.company_name} {v.city ? `(${v.city})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-row-label">
                M/S.<span className="req">*</span>
              </div>
              <input
                type="text"
                className="input"
                placeholder="Vendor / Supplier name"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-row-label">Address</div>
              <textarea
                className="textarea"
                rows={2}
                placeholder="Vendor billing address"
                value={vendorAddress}
                onChange={(e) => setVendorAddress(e.target.value)}
              />
            </div>

            <div className="form-row">
              <div className="form-row-label">Contact Person</div>
              <input
                type="text"
                className="input"
                value={vendorContact}
                onChange={(e) => setVendorContact(e.target.value)}
              />
            </div>

            <div className="form-row">
              <div className="form-row-label">Phone No</div>
              <input
                type="text"
                className="input"
                value={vendorPhone}
                onChange={(e) => setVendorPhone(e.target.value)}
              />
            </div>

            <div className="form-row">
              <div className="form-row-label">GSTIN / PAN</div>
              <input
                type="text"
                className="input"
                value={vendorGstin}
                onChange={(e) => setVendorGstin(e.target.value.toUpperCase())}
              />
            </div>

            <div className="form-row">
              <div className="form-row-label">Rev. Charge</div>
              <select
                className="select"
                value={reverseCharge}
                onChange={(e) => setReverseCharge(e.target.value)}
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </div>

            <div className="form-row" style={{ marginBottom: 0 }}>
              <div className="form-row-label">
                Place of Supply<span className="req">*</span>
              </div>
              <select
                className="select"
                value={placeOfSupply}
                onChange={(e) => setPlaceOfSupply(e.target.value)}
                required
              >
                <option value="">Select State</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Purchase Bill Detail Card */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Purchase Bill Detail</h2>
          </div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-row-label">
                Invoice No.<span className="req">*</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '95px 1fr', gap: 8 }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Prefix"
                  title="Purchase Prefix"
                  value={billPrefix}
                  onChange={(e) => setBillPrefix(e.target.value)}
                />
                <input
                  type="number"
                  min="1"
                  className="input"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-row-label">
                Date<span className="req">*</span>
              </div>
              <input
                type="date"
                className="input"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-row-label">Due Date</div>
              <input
                type="date"
                className="input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div
              style={{
                marginTop: 22,
                padding: 14,
                borderRadius: 10,
                background: 'var(--teal-light)',
                color: 'var(--teal-dark)',
                fontSize: 13,
              }}
            >
              <strong>Automatic Stock Update:</strong> Saving this purchase bill immediately adds the
              purchased quantities of each linked product to your inventory.
            </div>
          </div>
        </div>
      </div>

      {/* Product Items Card */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Product Items</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <span style={{ color: 'var(--muted)', fontWeight: 500 }}>Discount :</span>
              <div className="unit-toggle">
                <button
                  type="button"
                  className={discountMode === 'Rs' ? 'active' : ''}
                  onClick={() => setDiscountMode('Rs')}
                >
                  Rs
                </button>
                <button
                  type="button"
                  className={discountMode === '%' ? 'active' : ''}
                  onClick={() => setDiscountMode('%')}
                >
                  %
                </button>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setProductDrawerOpen(true)}
            >
              <PackagePlus size={14} />
              New Product
            </button>
          </div>
        </div>

        <div className="card-body" style={{ padding: 16 }}>
          <div className="table-wrap">
            <table className="line-items-table">
              <thead>
                <tr>
                  <th style={{ width: 42 }}>SR.</th>
                  <th style={{ minWidth: 240 }}>PRODUCT / OTHER CHARGES</th>
                  <th style={{ width: 105 }}>HSN/SAC</th>
                  <th style={{ width: 110 }}>QTY. / STOCK</th>
                  <th style={{ width: 92 }}>UOM</th>
                  <th style={{ width: 115 }}>PRICE (RS)</th>
                  <th style={{ width: 95 }}>DISCOUNT ({discountMode})</th>
                  <th style={{ width: 125 }}>{calc.intraState ? 'CGST + SGST' : 'IGST'}</th>
                  <th style={{ width: 125 }}>TOTAL</th>
                  <th style={{ width: 42 }}></th>
                </tr>
              </thead>
              <tbody>
                {calc.items.map((row, idx) => (
                  <tr key={row.key}>
                    <td style={{ textAlign: 'center', fontWeight: 600, paddingTop: 14 }}>
                      {idx + 1}
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ marginBottom: 6 }}
                        value={row.product_id}
                        onChange={(e) => handleProductPick(idx, e.target.value)}
                      >
                        <option value="">-- Select Product --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (Stock: {Number(p.stock_qty)})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        className="input"
                        placeholder="Enter Product name"
                        value={row.product_name}
                        onChange={(e) => updateRow(idx, 'product_name', e.target.value)}
                      />
                      <textarea
                        className="line-item-note"
                        rows={1}
                        placeholder="Item Note..."
                        value={row.item_note}
                        onChange={(e) => updateRow(idx, 'item_note', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="input"
                        placeholder="HSN/SAC"
                        value={row.hsn_sac}
                        onChange={(e) => updateRow(idx, 'hsn_sac', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input"
                        value={items[idx].qty}
                        onChange={(e) => updateRow(idx, 'qty', e.target.value)}
                      />
                      {row.available_stock !== null && (
                        <div style={{ fontSize: 11, color: 'var(--teal)', marginTop: 4, fontWeight: 600 }}>
                          Curr: {row.available_stock} → {Number(row.available_stock) + Number(row.qty || 0)}
                        </div>
                      )}
                    </td>
                    <td>
                      <select
                        className="select"
                        value={row.uom}
                        onChange={(e) => updateRow(idx, 'uom', e.target.value)}
                      >
                        {UOM_OPTIONS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input"
                        value={items[idx].price}
                        onChange={(e) => updateRow(idx, 'price', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input"
                        value={items[idx].discount}
                        onChange={(e) => updateRow(idx, 'discount', e.target.value)}
                      />
                    </td>
                    <td>
                      <select
                        className="select"
                        value={row.tax_rate}
                        onChange={(e) => updateRow(idx, 'tax_rate', Number(e.target.value))}
                      >
                        {GST_RATES.map((r) => (
                          <option key={r} value={r}>
                            {r}%
                          </option>
                        ))}
                      </select>
                      <div
                        style={{
                          marginTop: 5,
                          background: '#F1F5F9',
                          borderRadius: 4,
                          padding: '3px 6px',
                          fontSize: 11.5,
                          textAlign: 'center',
                          fontWeight: 600,
                        }}
                      >
                        ₹ {formatINR(row.cgst_amount + row.sgst_amount + row.igst_amount)}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, paddingTop: 14 }}>
                      ₹ {formatINR(row.total_amount)}
                    </td>
                    <td style={{ textAlign: 'center', paddingTop: 10 }}>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm btn-icon"
                        onClick={() => removeRow(idx)}
                        title="Remove row"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}

                <tr className="totals-highlight-row">
                  <td colSpan={3} style={{ textAlign: 'right' }}>
                    Total Inv. Val
                  </td>
                  <td>{calc.totalQty}</td>
                  <td></td>
                  <td>₹ {formatINR(calc.subtotal)}</td>
                  <td>₹ {formatINR(calc.totalDiscount)}</td>
                  <td>₹ {formatINR(calc.totalTax)}</td>
                  <td colSpan={2}>₹ {formatINR(calc.itemsTaxable + calc.totalTax)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-soft btn-sm" onClick={addRow}>
              <Plus size={14} />
              Add Item Row
            </button>
          </div>

          {/* Bottom Split matching Attachment 2 */}
          <div className="invoice-bottom-grid">
            <div>
              <div className="form-section-title" style={{ marginTop: 6 }}>
                Terms & Condition / Additional Note
              </div>
              <div className="form-row">
                <div className="form-row-label">Title</div>
                <input
                  type="text"
                  className="input"
                  value={termsTitle}
                  onChange={(e) => setTermsTitle(e.target.value)}
                />
              </div>
              <div className="form-row">
                <div className="form-row-label">Detail</div>
                <textarea
                  className="textarea"
                  rows={3}
                  value={termsDetail}
                  onChange={(e) => setTermsDetail(e.target.value)}
                />
              </div>
              <div className="form-row">
                <div className="form-row-label">Document Note / Remarks</div>
                <div>
                  <textarea
                    className="textarea"
                    rows={2}
                    placeholder="Internal remarks..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                  <div className="field-hint">
                    <em>Not Visible on Print</em>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Summary Box */}
            <div>
              <div className="summary-row">
                <span>Taxable</span>
                <strong>₹ {formatINR(calc.itemsTaxable)}</strong>
              </div>

              <div style={{ padding: '8px 4px' }}>
                <button
                  type="button"
                  onClick={() => setShowAddCharge((v) => !v)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--teal)',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                    fontSize: 13,
                  }}
                >
                  {showAddCharge ? '− Remove Additional Charge' : '+ Add Additional Charge'}
                </button>
                {showAddCharge && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 8, marginTop: 8 }}>
                    <input
                      type="text"
                      className="input"
                      placeholder="Charge label"
                      value={additionalChargeLabel}
                      onChange={(e) => setAdditionalChargeLabel(e.target.value)}
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="input"
                      placeholder="0.00"
                      value={additionalCharge}
                      onChange={(e) => setAdditionalCharge(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="summary-row">
                <span>Total Taxable</span>
                <strong>₹ {formatINR(calc.totalTaxable)}</strong>
              </div>

              <div className="summary-row">
                <span>
                  Total Tax ({calc.intraState ? 'CGST + SGST' : 'IGST'})
                </span>
                <strong>₹ {formatINR(calc.totalTax)}</strong>
              </div>

              <div className="summary-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  Round Off
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={roundOffEnabled}
                      onChange={(e) => setRoundOffEnabled(e.target.checked)}
                    />
                    <span className="switch-track" />
                  </label>
                </span>
                <strong>
                  {calc.roundOff >= 0 ? '+' : ''}
                  {formatINR(calc.roundOff)}
                </strong>
              </div>

              <div className="summary-grand">
                <span>Grand Total</span>
                <span>₹ {formatINR(calc.grandTotal)}</span>
              </div>

              <div style={{ padding: '8px 4px 12px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 3 }}>
                  Total in Words
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink)' }}>
                  ₹ {amountToIndianWords(calc.grandTotal).toUpperCase()}
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 4px',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  Payment Type<span className="req">*</span>
                </span>
                <div className="payment-pills">
                  {['CREDIT', 'CASH', 'CHEQUE', 'ONLINE'].map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      className={`payment-pill ${paymentType === pt ? 'active' : ''}`}
                      onClick={() => {
                        setPaymentType(pt);
                        setPaidManuallyEdited(false);
                      }}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="summary-row">
                <span>Amount Paid (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="input"
                  style={{ width: 140, textAlign: 'right', fontWeight: 600 }}
                  value={paidAmount}
                  onChange={(e) => {
                    setPaidManuallyEdited(true);
                    setPaidAmount(e.target.value);
                  }}
                />
              </div>

              <div className="summary-row">
                <span>Balance Payable</span>
                <strong style={{ color: balanceAmount > 0 ? 'var(--warning)' : 'var(--success)' }}>
                  ₹ {formatINR(balanceAmount)}
                </strong>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 10,
                  marginTop: 18,
                }}
              >
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => navigate('/purchases')}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-soft"
                  disabled={saving}
                  onClick={() => savePurchase(true)}
                >
                  <Printer size={15} />
                  Save & Print
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Save size={15} />
                  {saving ? 'Saving...' : 'Save Purchase'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>

      <PartyDrawer
        open={vendorDrawerOpen}
        onClose={() => setVendorDrawerOpen(false)}
        defaultType="vendor"
        onSaved={(newVendor) => {
          setVendors((prev) => [newVendor, ...prev]);
          handleSelectVendor(newVendor.id);
        }}
      />

      <ProductDrawer
        open={productDrawerOpen}
        onClose={() => setProductDrawerOpen(false)}
        onSaved={(newProd) => {
          setProducts((prev) =>
            [...prev.filter((p) => p.id !== newProd.id), newProd].sort((a, b) =>
              (a.name || '').localeCompare(b.name || '')
            )
          );
          setItems((prev) => {
            const emptyIdx = prev.findIndex((r) => !r.product_id && !r.product_name.trim());
            if (emptyIdx !== -1) {
              return prev.map((r, i) => (i === emptyIdx ? applyProductToRow(r, newProd) : r));
            }
            return [...prev, applyProductToRow(EMPTY_ROW(), newProd)];
          });
        }}
      />
    </>
  );
}

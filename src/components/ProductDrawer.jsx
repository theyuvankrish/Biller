import React, { useEffect, useState } from 'react';
import { ClipboardList, Percent, IndianRupee, Boxes, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import Drawer from './Drawer';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { GST_RATES, UOM_OPTIONS, round2 } from '../lib/gst';

const COMMON_HSN = [
  { code: '8471', label: 'Computers & Peripherals (18%)' },
  { code: '8517', label: 'Mobile Phones & Telecom (18%)' },
  { code: '9403', label: 'Furniture & Fixtures (18%)' },
  { code: '2523', label: 'Cement & Construction Material (28%)' },
  { code: '7308', label: 'Iron & Steel Structures (18%)' },
  { code: '6109', label: 'Apparel / Garments (5% / 12%)' },
  { code: '3004', label: 'Medicaments / Pharma (12%)' },
  { code: '9983', label: 'IT / Professional Services SAC (18%)' },
  { code: '9954', label: 'Construction Services SAC (18%)' },
];

const INITIAL_PRODUCT = {
  item_type: 'product',
  name: '',
  note: '',
  barcode: '',
  hsn_sac: '',
  uom: 'PCS',
  tax_rate: 18,
  cess_percent: '',
  cess_amount: '',
  cess_type: 'Fixed',
  sell_price: '',
  sell_price_incl_tax: '',
  sale_discount: '',
  sale_discount_type: 'Rupee',
  purchase_price: '',
  purchase_price_incl_tax: '',
  purchase_discount: '',
  purchase_discount_type: 'Rupee',
  stock_qty: 0,
  low_stock_alert: 5,
};

export default function ProductDrawer({ open, onClose, editingProduct = null, onSaved }) {
  const { user } = useAuth();
  const [form, setForm] = useState(INITIAL_PRODUCT);
  const [showHsnFinder, setShowHsnFinder] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setShowHsnFinder(false);
    if (editingProduct) {
      setForm({
        ...INITIAL_PRODUCT,
        ...editingProduct,
        cess_percent: editingProduct.cess_percent || '',
        cess_amount: editingProduct.cess_amount || '',
        sell_price: editingProduct.sell_price ?? '',
        sell_price_incl_tax: editingProduct.sell_price_incl_tax ?? '',
        sale_discount: editingProduct.sale_discount || '',
        purchase_price: editingProduct.purchase_price ?? '',
        purchase_price_incl_tax: editingProduct.purchase_price_incl_tax ?? '',
        purchase_discount: editingProduct.purchase_discount || '',
      });
    } else {
      setForm(INITIAL_PRODUCT);
    }
  }, [open, editingProduct]);

  const setField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleTaxChange = (newRateStr) => {
    const rate = Number(newRateStr) || 0;
    setForm((prev) => {
      const next = { ...prev, tax_rate: rate };
      if (prev.sell_price !== '' && !Number.isNaN(Number(prev.sell_price))) {
        next.sell_price_incl_tax = round2(Number(prev.sell_price) * (1 + rate / 100));
      }
      if (prev.purchase_price !== '' && !Number.isNaN(Number(prev.purchase_price))) {
        next.purchase_price_incl_tax = round2(Number(prev.purchase_price) * (1 + rate / 100));
      }
      return next;
    });
  };

  const handleSellExclChange = (val) => {
    if (val === '') {
      setForm((prev) => ({ ...prev, sell_price: '', sell_price_incl_tax: '' }));
      return;
    }
    const num = Number(val);
    const rate = Number(form.tax_rate) || 0;
    setForm((prev) => ({
      ...prev,
      sell_price: val,
      sell_price_incl_tax: Number.isNaN(num) ? '' : round2(num * (1 + rate / 100)),
    }));
  };

  const handleSellInclChange = (val) => {
    if (val === '') {
      setForm((prev) => ({ ...prev, sell_price: '', sell_price_incl_tax: '' }));
      return;
    }
    const num = Number(val);
    const rate = Number(form.tax_rate) || 0;
    setForm((prev) => ({
      ...prev,
      sell_price_incl_tax: val,
      sell_price: Number.isNaN(num) ? '' : round2(num / (1 + rate / 100)),
    }));
  };

  const handlePurchaseExclChange = (val) => {
    if (val === '') {
      setForm((prev) => ({ ...prev, purchase_price: '', purchase_price_incl_tax: '' }));
      return;
    }
    const num = Number(val);
    const rate = Number(form.tax_rate) || 0;
    setForm((prev) => ({
      ...prev,
      purchase_price: val,
      purchase_price_incl_tax: Number.isNaN(num) ? '' : round2(num * (1 + rate / 100)),
    }));
  };

  const handlePurchaseInclChange = (val) => {
    if (val === '') {
      setForm((prev) => ({ ...prev, purchase_price: '', purchase_price_incl_tax: '' }));
      return;
    }
    const num = Number(val);
    const rate = Number(form.tax_rate) || 0;
    setForm((prev) => ({
      ...prev,
      purchase_price_incl_tax: val,
      purchase_price: Number.isNaN(num) ? '' : round2(num / (1 + rate / 100)),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;
    if (!form.name.trim()) {
      toast.error('Product / Service Name is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        user_id: user.id,
        item_type: form.item_type,
        name: form.name.trim(),
        note: form.note.trim(),
        barcode: form.barcode.trim(),
        hsn_sac: form.hsn_sac.trim(),
        uom: form.uom || 'PCS',
        tax_rate: Number(form.tax_rate) || 0,
        cess_percent: Number(form.cess_percent) || 0,
        cess_amount: Number(form.cess_amount) || 0,
        cess_type: form.cess_type || 'Fixed',
        sell_price: Number(form.sell_price) || 0,
        sell_price_incl_tax: Number(form.sell_price_incl_tax) || 0,
        sale_discount: Number(form.sale_discount) || 0,
        sale_discount_type: form.sale_discount_type || 'Rupee',
        purchase_price: Number(form.purchase_price) || 0,
        purchase_price_incl_tax: Number(form.purchase_price_incl_tax) || 0,
        purchase_discount: Number(form.purchase_discount) || 0,
        purchase_discount_type: form.purchase_discount_type || 'Rupee',
        stock_qty: form.item_type === 'product' ? Number(form.stock_qty) || 0 : 0,
        low_stock_alert: form.item_type === 'product' ? Number(form.low_stock_alert) || 0 : 0,
        updated_at: new Date().toISOString(),
      };

      let saved;
      if (editingProduct?.id) {
        const { data, error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id)
          .select()
          .single();
        if (error) throw error;
        saved = data;
        toast.success('Product updated!');
      } else {
        const { data, error } = await supabase
          .from('products')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        saved = data;

        if (saved.item_type === 'product' && Number(saved.stock_qty) > 0) {
          await supabase.from('stock_movements').insert({
            user_id: user.id,
            product_id: saved.id,
            qty_change: Number(saved.stock_qty),
            movement_type: 'opening',
            note: 'Opening Stock',
          });
        }
        toast.success('Product added!');
      }

      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      toast.error(err.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editingProduct ? 'Edit Product / Service' : 'Add Products / Services'}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="product-form" className="btn btn-primary" disabled={saving}>
            <Save size={15} />
            {saving ? 'Saving...' : 'Save'}
          </button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit}>
        {/* Section 1: Product Detail (Attachment 6) */}
        <div className="form-section-title">
          <ClipboardList size={17} color="var(--teal)" />
          <span>Product Detail</span>
        </div>

        <div className="form-row">
          <div className="form-row-label">Item Type</div>
          <div className="radio-group">
            <label className="radio-option">
              <input
                type="radio"
                name="item_type"
                checked={form.item_type === 'product'}
                onChange={() => setField('item_type', 'product')}
              />
              Product
            </label>
            <label className="radio-option">
              <input
                type="radio"
                name="item_type"
                checked={form.item_type === 'service'}
                onChange={() => setField('item_type', 'service')}
              />
              Service
            </label>
            <label className="radio-option">
              <input
                type="radio"
                name="item_type"
                checked={form.item_type === 'additional_charge'}
                onChange={() => setField('item_type', 'additional_charge')}
              />
              Additional Charges
            </label>
          </div>
        </div>

        <div className="form-row">
          <div className="form-row-label">
            Name<span className="req">*</span>
          </div>
          <input
            type="text"
            className="input"
            placeholder="Enter product or service name"
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            required
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Product Note</div>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Description or item specification (optional)"
            value={form.note}
            onChange={(e) => setField('note', e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Barcode No.</div>
          <input
            type="text"
            className="input"
            placeholder="SKU or Barcode number"
            value={form.barcode}
            onChange={(e) => setField('barcode', e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">HSN/SAC Code</div>
          <div>
            <div className="input-addon-wrap">
              <input
                type="text"
                className="input"
                placeholder="Enter HSN or SAC code"
                value={form.hsn_sac}
                onChange={(e) => setField('hsn_sac', e.target.value)}
              />
              <button
                type="button"
                className="input-addon-btn"
                onClick={() => setShowHsnFinder((v) => !v)}
              >
                Find
              </button>
            </div>
            {showHsnFinder && (
              <div
                style={{
                  marginTop: 8,
                  padding: 10,
                  borderRadius: 8,
                  background: '#F8FAFC',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                {COMMON_HSN.map((h) => (
                  <button
                    key={h.code}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setField('hsn_sac', h.code);
                      setShowHsnFinder(false);
                    }}
                  >
                    <strong>{h.code}</strong> — {h.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="form-row">
          <div className="form-row-label">Unit of Measurement</div>
          <select
            className="select"
            value={form.uom}
            onChange={(e) => setField('uom', e.target.value)}
          >
            {UOM_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        {/* Section 2: Tax (Attachment 6) */}
        <div className="form-section-title">
          <Percent size={17} color="var(--teal)" />
          <span>Tax</span>
        </div>

        <div className="form-row">
          <div className="form-row-label">
            Tax <span className="req">*</span>
          </div>
          <select
            className="select"
            value={form.tax_rate}
            onChange={(e) => handleTaxChange(e.target.value)}
          >
            {GST_RATES.map((r) => (
              <option key={r} value={r}>
                GST @ {r}%
              </option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <div className="form-row-label">CESS %</div>
          <input
            type="number"
            min="0"
            step="0.01"
            className="input"
            placeholder="0"
            value={form.cess_percent}
            onChange={(e) => setField('cess_percent', e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">CESS Amount</div>
          <div className="input-combo">
            <input
              type="number"
              min="0"
              step="0.01"
              className="input"
              placeholder="0.00"
              value={form.cess_amount}
              onChange={(e) => setField('cess_amount', e.target.value)}
            />
            <select
              className="select"
              value={form.cess_type}
              onChange={(e) => setField('cess_type', e.target.value)}
            >
              <option value="Fixed">Fixed</option>
              <option value="Per Unit">Per Unit</option>
            </select>
          </div>
        </div>

        {/* Section 3: Pricing (Attachment 5) */}
        <div className="form-section-title">
          <IndianRupee size={17} color="var(--teal)" />
          <span>Pricing</span>
        </div>

        <div className="form-row">
          <div className="form-row-label">Sell Price</div>
          <input
            type="number"
            min="0"
            step="0.01"
            className="input"
            placeholder="0.00 (Excl. Tax)"
            value={form.sell_price}
            onChange={(e) => handleSellExclChange(e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Sell Price (Incl. Tax)</div>
          <input
            type="number"
            min="0"
            step="0.01"
            className="input"
            placeholder="Auto-calculated with GST"
            value={form.sell_price_incl_tax}
            onChange={(e) => handleSellInclChange(e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Sale Discount</div>
          <div className="input-combo">
            <input
              type="number"
              min="0"
              step="0.01"
              className="input"
              placeholder="0"
              value={form.sale_discount}
              onChange={(e) => setField('sale_discount', e.target.value)}
            />
            <select
              className="select"
              value={form.sale_discount_type}
              onChange={(e) => setField('sale_discount_type', e.target.value)}
            >
              <option value="Rupee">Rupee</option>
              <option value="Percent">%</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="form-row-label">Purchase Price</div>
          <input
            type="number"
            min="0"
            step="0.01"
            className="input"
            placeholder="0.00 (Excl. Tax)"
            value={form.purchase_price}
            onChange={(e) => handlePurchaseExclChange(e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Purchase Price (Incl. Tax)</div>
          <input
            type="number"
            min="0"
            step="0.01"
            className="input"
            placeholder="Auto-calculated with GST"
            value={form.purchase_price_incl_tax}
            onChange={(e) => handlePurchaseInclChange(e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Purchase Discount</div>
          <div className="input-combo">
            <input
              type="number"
              min="0"
              step="0.01"
              className="input"
              placeholder="0"
              value={form.purchase_discount}
              onChange={(e) => setField('purchase_discount', e.target.value)}
            />
            <select
              className="select"
              value={form.purchase_discount_type}
              onChange={(e) => setField('purchase_discount_type', e.target.value)}
            >
              <option value="Rupee">Rupee</option>
              <option value="Percent">%</option>
            </select>
          </div>
        </div>

        {/* Section 4: Inventory Stock */}
        {form.item_type === 'product' && (
          <>
            <div className="form-section-title">
              <Boxes size={17} color="var(--teal)" />
              <span>Inventory & Stock</span>
            </div>

            <div className="form-row">
              <div className="form-row-label">
                {editingProduct ? 'Current Stock' : 'Opening Stock'}
              </div>
              <input
                type="number"
                step="0.01"
                className="input"
                value={form.stock_qty}
                onChange={(e) => setField('stock_qty', e.target.value)}
              />
            </div>

            <div className="form-row">
              <div className="form-row-label">Low Stock Alert</div>
              <input
                type="number"
                min="0"
                step="1"
                className="input"
                value={form.low_stock_alert}
                onChange={(e) => setField('low_stock_alert', e.target.value)}
              />
            </div>
          </>
        )}
      </form>
    </Drawer>
  );
}

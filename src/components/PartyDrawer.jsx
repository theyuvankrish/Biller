import React, { useEffect, useState } from 'react';
import { ClipboardList, MapPin, FileText, Plus, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Drawer from '../components/Drawer';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { INDIAN_STATES, validateGSTIN, getStateByName } from '../lib/gst';

const INITIAL_FORM = {
  company_type: 'customer',
  gstin: '',
  company_name: '',
  contact_person: '',
  phone: '',
  email: '',
  registration_type: 'Unregistered',
  pan: '',
  billing_address1: '',
  billing_address2: '',
  landmark: '',
  city: '',
  country: 'India',
  state: '',
  pincode: '',
  eway_distance_km: '',
  has_shipping: false,
  shipping_address1: '',
  shipping_address2: '',
  shipping_city: '',
  shipping_state: '',
  shipping_pincode: '',
};

export default function PartyDrawer({
  open,
  onClose,
  defaultType = 'customer',
  editingParty = null,
  onSaved,
}) {
  const { user, company } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [gstinError, setGstinError] = useState('');
  const [saving, setSaving] = useState(false);
  const isCustomer = defaultType !== 'vendor';
  const roleLabel = isCustomer ? 'Customer' : 'Vendor';

  useEffect(() => {
    if (!open) return;
    setGstinError('');
    if (editingParty) {
      setForm({
        ...INITIAL_FORM,
        ...editingParty,
        eway_distance_km: editingParty.eway_distance_km ?? '',
      });
    } else {
      setForm({
        ...INITIAL_FORM,
        company_type: defaultType,
        state: company?.state || '',
      });
    }
  }, [open, editingParty, defaultType, company]);

  const setField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleAutoFillGstin = () => {
    const res = validateGSTIN(form.gstin);
    if (!res.valid) {
      setGstinError(res.message);
      toast.error(res.message);
      return;
    }
    setGstinError('');
    setForm((prev) => ({
      ...prev,
      gstin: res.gstin,
      pan: res.pan,
      state: res.stateName,
      registration_type: 'Regular',
    }));
    toast.success(`GSTIN verified! State (${res.stateName}) & PAN (${res.pan}) auto-filled.`);
  };

  const handleAutoDistance = () => {
    if (!form.pincode) {
      toast.error('Enter party pincode first to estimate E-Way distance.');
      return;
    }
    const compPin = Number(company?.pincode || 600001);
    const partyPin = Number(form.pincode || compPin);
    const approx = Math.max(5, Math.min(1800, Math.round(Math.abs(compPin - partyPin) / 120)));
    setField('eway_distance_km', approx);
    toast.success(`Estimated E-Way Bill distance: ${approx} km`);
  };

  const copyBillingToShipping = () => {
    setForm((prev) => ({
      ...prev,
      shipping_address1: prev.billing_address1,
      shipping_address2: prev.billing_address2,
      shipping_city: prev.city,
      shipping_state: prev.state,
      shipping_pincode: prev.pincode,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;

    if (!form.company_name.trim()) {
      toast.error(`${roleLabel} Name is required.`);
      return;
    }
    if (!form.city.trim() || !form.state) {
      toast.error('City and State are required.');
      return;
    }
    if (form.gstin.trim()) {
      const check = validateGSTIN(form.gstin);
      if (!check.valid) {
        setGstinError(check.message);
        toast.error(check.message);
        return;
      }
    }

    setSaving(true);
    try {
      const stateObj = getStateByName(form.state);
      const payload = {
        user_id: user.id,
        company_type: form.company_type,
        gstin: form.gstin.trim().toUpperCase(),
        company_name: form.company_name.trim(),
        contact_person: form.contact_person.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        registration_type: form.registration_type,
        pan: form.pan.trim().toUpperCase(),
        billing_address1: form.billing_address1.trim(),
        billing_address2: form.billing_address2.trim(),
        landmark: form.landmark.trim(),
        city: form.city.trim(),
        country: form.country || 'India',
        state: form.state,
        state_code: stateObj?.code || '',
        pincode: form.pincode.trim(),
        eway_distance_km: Number(form.eway_distance_km) || 0,
        has_shipping: Boolean(form.has_shipping),
        shipping_address1: form.has_shipping ? form.shipping_address1.trim() : '',
        shipping_address2: form.has_shipping ? form.shipping_address2.trim() : '',
        shipping_city: form.has_shipping ? form.shipping_city.trim() : '',
        shipping_state: form.has_shipping ? form.shipping_state : '',
        shipping_pincode: form.has_shipping ? form.shipping_pincode.trim() : '',
        updated_at: new Date().toISOString(),
      };

      let result;
      if (editingParty?.id) {
        const { data, error } = await supabase
          .from('parties')
          .update(payload)
          .eq('id', editingParty.id)
          .select()
          .single();
        if (error) throw error;
        result = data;
        toast.success('Updated successfully!');
      } else {
        const { data, error } = await supabase
          .from('parties')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        result = data;
        toast.success('Added successfully!');
      }

      onSaved?.(result);
      onClose?.();
    } catch (err) {
      toast.error(err.message || 'Failed to save party.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`${editingParty ? 'Edit' : 'Add'} ${roleLabel}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="party-form" className="btn btn-primary" disabled={saving}>
            <Save size={15} />
            {saving ? 'Saving...' : 'Save'}
          </button>
        </>
      }
    >
      <form id="party-form" onSubmit={handleSubmit}>
        <div className="form-section-title">
          <ClipboardList size={17} color="var(--teal)" />
          <span>{roleLabel} Detail</span>
        </div>

        <div className="form-row">
          <div className="form-row-label">GSTIN</div>
          <div>
            <div className="input-addon-wrap">
              <input
                type="text"
                maxLength={15}
                className={`input ${gstinError ? 'input-error' : ''}`}
                placeholder="Enter 15-digit GSTIN (optional)"
                value={form.gstin}
                onChange={(e) => {
                  setField('gstin', e.target.value.toUpperCase());
                  setGstinError('');
                }}
              />
              <button type="button" className="input-addon-btn" onClick={handleAutoFillGstin}>
                Auto Fill
              </button>
            </div>
            {gstinError && <div className="field-error">{gstinError}</div>}
          </div>
        </div>

        <div className="form-row">
          <div className="form-row-label">
            {roleLabel} Name <span className="req">*</span>
          </div>
          <input
            type="text"
            className="input"
            placeholder={`${roleLabel} name`}
            value={form.company_name}
            onChange={(e) => setField('company_name', e.target.value)}
            required
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Contact Person</div>
          <input
            type="text"
            className="input"
            placeholder="Contact person name"
            value={form.contact_person}
            onChange={(e) => setField('contact_person', e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Contact No</div>
          <input
            type="tel"
            className="input"
            placeholder="Phone / mobile number"
            value={form.phone}
            onChange={(e) => setField('phone', e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Email</div>
          <input
            type="email"
            className="input"
            placeholder="Email address"
            value={form.email}
            onChange={(e) => setField('email', e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Registration Type</div>
          <select
            className="select"
            value={form.registration_type}
            onChange={(e) => setField('registration_type', e.target.value)}
          >
            <option value="Unregistered">Unregistered</option>
            <option value="Regular">Regular (GST Registered)</option>
            <option value="Composition">Composition</option>
            <option value="Consumer">Consumer</option>
            <option value="Overseas">Overseas</option>
          </select>
        </div>

        <div className="form-row">
          <div className="form-row-label">PAN</div>
          <input
            type="text"
            maxLength={10}
            className="input"
            placeholder="10-character PAN"
            value={form.pan}
            onChange={(e) => setField('pan', e.target.value.toUpperCase())}
          />
        </div>

        {/* Billing Address */}
        <div className="form-section-title">
          <FileText size={17} color="var(--teal)" />
          <span>Billing Address</span>
        </div>

        <div className="form-row">
          <div className="form-row-label">Address</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="text"
              className="input"
              placeholder="Address line 1"
              value={form.billing_address1}
              onChange={(e) => setField('billing_address1', e.target.value)}
            />
            <input
              type="text"
              className="input"
              placeholder="Address line 2"
              value={form.billing_address2}
              onChange={(e) => setField('billing_address2', e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-row-label">Landmark</div>
          <input
            type="text"
            className="input"
            placeholder="Nearby landmark"
            value={form.landmark}
            onChange={(e) => setField('landmark', e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">
            City <span className="req">*</span>
          </div>
          <input
            type="text"
            className="input"
            placeholder="Enter city"
            value={form.city}
            onChange={(e) => setField('city', e.target.value)}
            required
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">
            Country <span className="req">*</span>
          </div>
          <select
            className="select"
            value={form.country}
            onChange={(e) => setField('country', e.target.value)}
          >
            <option value="India">India</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div className="form-row">
          <div className="form-row-label">
            State <span className="req">*</span>
          </div>
          <select
            className="select"
            value={form.state}
            onChange={(e) => setField('state', e.target.value)}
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

        <div className="form-row">
          <div className="form-row-label">Pincode</div>
          <input
            type="text"
            maxLength={6}
            className="input"
            placeholder="6-digit pincode"
            value={form.pincode}
            onChange={(e) => setField('pincode', e.target.value.replace(/\D/g, ''))}
          />
        </div>

        {isCustomer && (
        <>
        <div className="form-row">
          <div className="form-row-label">Distance for E-Way Bill (in Km)</div>
          <div className="input-addon-wrap">
            <input
              type="number"
              min="0"
              className="input"
              placeholder="0"
              value={form.eway_distance_km}
              onChange={(e) => setField('eway_distance_km', e.target.value)}
            />
            <button type="button" className="input-addon-btn" onClick={handleAutoDistance}>
              Auto Fill
            </button>
          </div>
        </div>

        {/* Shipping Address matching bottom of Attachment 4 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 14,
            marginTop: 18,
            borderTop: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <MapPin size={17} color="var(--teal)" />
            <span>Shipping Address</span>
          </div>
          {!form.has_shipping ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setField('has_shipping', true)}
            >
              <Plus size={14} />
              Add
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-soft btn-sm" onClick={copyBillingToShipping}>
                Copy Billing
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setField('has_shipping', false)}
              >
                <Trash2 size={13} />
                Remove
              </button>
            </div>
          )}
        </div>

        {form.has_shipping && (
          <div style={{ marginTop: 14 }}>
            <div className="form-row">
              <div className="form-row-label">Shipping Address</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Shipping address line 1"
                  value={form.shipping_address1}
                  onChange={(e) => setField('shipping_address1', e.target.value)}
                />
                <input
                  type="text"
                  className="input"
                  placeholder="Shipping address line 2"
                  value={form.shipping_address2}
                  onChange={(e) => setField('shipping_address2', e.target.value)}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-row-label">City</div>
              <input
                type="text"
                className="input"
                placeholder="Shipping city"
                value={form.shipping_city}
                onChange={(e) => setField('shipping_city', e.target.value)}
              />
            </div>
            <div className="form-row">
              <div className="form-row-label">State</div>
              <select
                className="select"
                value={form.shipping_state}
                onChange={(e) => setField('shipping_state', e.target.value)}
              >
                <option value="">Select State</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <div className="form-row-label">Pincode</div>
              <input
                type="text"
                maxLength={6}
                className="input"
                placeholder="Shipping pincode"
                value={form.shipping_pincode}
                onChange={(e) => setField('shipping_pincode', e.target.value.replace(/\D/g, ''))}
              />
            </div>
          </div>
        )}
        </>
        )}
      </form>
    </Drawer>
  );
}

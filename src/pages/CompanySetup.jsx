import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, X, Upload, Trash2, PhoneCall, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { INDIAN_STATES, validateGSTIN, getStateByName } from '../lib/gst';

export default function CompanySetup({ isSettingsPage = false }) {
  const { user, company, setCompany, signOut, dbMissingError } = useAuth();
  const navigate = useNavigate();

  const [hasGstin, setHasGstin] = useState(true);
  const [gstin, setGstin] = useState('');
  const [gstinError, setGstinError] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [pincode, setPincode] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');

  // Optional extra settings (Bank & Invoice defaults)
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [invoicePrefix, setInvoicePrefix] = useState('INV-');
  const [bankName, setBankName] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [termsDetail, setTermsDetail] = useState(
    'Subject to our home Jurisdiction.\nOur Responsibility Ceases as soon as goods leaves our Premises.'
  );

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      // Remove uploaded logos first (best effort)
      const { data: files } = await supabase.storage.from('logos').list(user.id);
      if (files?.length) {
        await supabase.storage.from('logos').remove(files.map((f) => `${user.id}/${f.name}`));
      }
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw error;
      toast.success('Your account has been deleted.');
      await signOut();
      navigate('/login');
    } catch (err) {
      toast.error(err.message || 'Could not delete account. Did you run 002_delete_account.sql?');
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (company) {
      setHasGstin(company.has_gstin ?? true);
      setGstin(company.gstin || '');
      setCompanyName(company.company_name || '');
      setFullName(company.full_name || '');
      setEmail(company.email || user?.email || '');
      setPhone(company.phone || '');
      setAddressLine1(company.address_line1 || '');
      setAddressLine2(company.address_line2 || '');
      setPincode(company.pincode || '');
      setCity(company.city || '');
      setStateName(company.state || '');
      setLogoUrl(company.logo_url || '');
      setLogoPreview(company.logo_url || '');
      setInvoicePrefix(company.invoice_prefix ?? '');
      setBankName(company.bank_name || '');
      setBankAccountNo(company.bank_account_no || '');
      setBankIfsc(company.bank_ifsc || '');
      if (company.terms_detail) setTermsDetail(company.terms_detail);
    } else if (user?.email) {
      setEmail(user.email);
    }
  }, [company, user]);

  const handleGstinChange = (val) => {
    const upper = val.toUpperCase().replace(/\s+/g, '');
    setGstin(upper);
    if (!upper) {
      setGstinError('');
      return;
    }
    if (upper.length === 15) {
      const check = validateGSTIN(upper);
      if (!check.valid) {
        setGstinError(check.message);
      } else {
        setGstinError('');
        setStateName(check.stateName);
      }
    } else {
      setGstinError('');
    }
  };

  const handleAutoFillGstin = () => {
    const check = validateGSTIN(gstin);
    if (!check.valid) {
      setGstinError(check.message);
      toast.error(check.message);
      return;
    }
    setGstinError('');
    setStateName(check.stateName);
    toast.success(`Valid GSTIN! State set to ${check.stateCode}-${check.stateName} (PAN: ${check.pan})`);
  };

  const handleLogoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose a PNG, JPG, or SVG image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo must be smaller than 2 MB.');
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const removeLogo = () => {
    setLogoFile(null);
    setLogoPreview('');
    setLogoUrl('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user) return;

    if (hasGstin) {
      const check = validateGSTIN(gstin);
      if (!check.valid) {
        setGstinError(check.message);
        toast.error(check.message);
        return;
      }
    }

    if (!companyName.trim() || !fullName.trim() || !addressLine1.trim() || !pincode.trim() || !city.trim() || !stateName) {
      toast.error('Please fill in all required (*) fields.');
      return;
    }

    setSaving(true);
    try {
      let finalLogoUrl = logoUrl;

      if (logoFile) {
        const ext = logoFile.name.split('.').pop() || 'png';
        const filePath = `${user.id}/company-logo-${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('logos')
          .upload(filePath, logoFile, { upsert: true });

        if (uploadErr) {
          throw new Error(`Logo upload failed: ${uploadErr.message}`);
        }
        const { data: pub } = supabase.storage.from('logos').getPublicUrl(filePath);
        finalLogoUrl = pub?.publicUrl || '';
      }

      const stateObj = getStateByName(stateName);
      const payload = {
        user_id: user.id,
        has_gstin: hasGstin,
        gstin: hasGstin ? gstin.trim().toUpperCase() : '',
        company_name: companyName.trim(),
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address_line1: addressLine1.trim(),
        address_line2: addressLine2.trim(),
        pincode: pincode.trim(),
        city: city.trim(),
        state: stateName,
        state_code: stateObj?.code || '',
        logo_url: finalLogoUrl,
        invoice_prefix: invoicePrefix,
        bank_name: bankName.trim(),
        bank_account_no: bankAccountNo.trim(),
        bank_ifsc: bankIfsc.trim().toUpperCase(),
        terms_detail: termsDetail,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('companies')
        .upsert(payload, { onConflict: 'user_id' })
        .select()
        .single();

      if (error) throw error;

      setCompany(data);
      toast.success('Business details saved!');
      navigate('/');
    } catch (err) {
      toast.error(err.message || 'Could not save business profile.');
    } finally {
      setSaving(false);
    }
  };

  const formContent = (
    <form onSubmit={handleSave}>
      {/* Modal Header matching Attachment 1 */}
      <div
        style={{
          padding: '20px 28px',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <h1 style={{ margin: 0, fontSize: 21, fontWeight: 700, color: 'var(--ink)' }}>
          {company ? 'Business Profile' : 'Add Your Business'}
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'var(--teal-light)',
              color: 'var(--teal)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PhoneCall size={16} />
          </div>
          <div style={{ lineHeight: 1.25 }}>
            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Biller GST Setup</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink)' }}>Quick Onboarding</div>
          </div>
        </div>
      </div>

      {dbMissingError && (
        <div
          style={{
            margin: '16px 28px 0',
            padding: '12px 14px',
            borderRadius: 8,
            background: 'var(--warning-bg)',
            border: '1px solid #FDE68A',
            color: '#92400E',
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
            fontSize: 13,
          }}
        >
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>Database tables not created yet.</strong> Open your Supabase Dashboard → SQL Editor and run{' '}
            <code>supabase/migrations/001_init.sql</code> before saving.
          </div>
        </div>
      )}

      {/* Form Body */}
      <div style={{ padding: '22px 28px' }}>
        {/* Logo Option */}
        <div className="form-row">
          <div className="form-row-label">Company Logo</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {logoPreview ? (
              <div
                style={{
                  width: 64,
                  height: 58,
                  borderRadius: 10,
                  border: '1px solid var(--border-strong)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#1B2832',
                  padding: 6,
                }}
              >
                <img
                  src={logoPreview}
                  alt="Company logo"
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                />
              </div>
            ) : (
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 10,
                  border: '1.5px dashed var(--teal-border)',
                  background: 'var(--teal-light)',
                  color: 'var(--teal)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                LOGO
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <label className="btn btn-soft btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} />
                  {logoPreview ? 'Change Logo' : 'Upload Logo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoSelect}
                    style={{ display: 'none' }}
                  />
                </label>
                {logoPreview && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={removeLogo}>
                    <Trash2 size={13} />
                    Remove
                  </button>
                )}
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                PNG, JPG or SVG (max 2 MB). Appears on your Tax Invoices.
              </span>
            </div>
          </div>
        </div>

        {/* Have GSTIN? */}
        <div className="form-row">
          <div className="form-row-label">Have GSTIN ?</div>
          <div className="radio-group">
            <label className="radio-option">
              <input
                type="radio"
                name="hasGstin"
                checked={hasGstin === true}
                onChange={() => setHasGstin(true)}
              />
              Yes
            </label>
            <label className="radio-option">
              <input
                type="radio"
                name="hasGstin"
                checked={hasGstin === false}
                onChange={() => {
                  setHasGstin(false);
                  setGstinError('');
                }}
              />
              No
            </label>
          </div>
        </div>

        {/* GSTIN */}
        {hasGstin && (
          <div className="form-row">
            <div className="form-row-label">GSTIN</div>
            <div>
              <div className="input-addon-wrap">
                <input
                  type="text"
                  maxLength={15}
                  className={`input ${gstinError ? 'input-error' : ''}`}
                  placeholder="Enter GSTIN (e.g. 33APQPK6153F1ZT)"
                  value={gstin}
                  onChange={(e) => handleGstinChange(e.target.value)}
                />
                <button type="button" className="input-addon-btn" onClick={handleAutoFillGstin}>
                  Auto Fill
                </button>
              </div>
              {gstinError && <div className="field-error">{gstinError}</div>}
            </div>
          </div>
        )}

        {/* Company Name */}
        <div className="form-row">
          <div className="form-row-label">
            Company Name<span className="req">*</span>
          </div>
          <input
            type="text"
            className="input"
            placeholder="Enter company name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            required
          />
        </div>

        {/* Full Name */}
        <div className="form-row">
          <div className="form-row-label">
            Full Name<span className="req">*</span>
          </div>
          <input
            type="text"
            className="input"
            placeholder="Enter full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </div>

        {/* Email & Phone */}
        <div className="form-row">
          <div className="form-row-label">Email</div>
          <input
            type="email"
            className="input"
            placeholder="Enter email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-row-label">Phone No.</div>
          <input
            type="tel"
            className="input"
            placeholder="Enter business phone number (printed on invoice)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        {/* Address Line 1 */}
        <div className="form-row">
          <div className="form-row-label">
            Address Line 1<span className="req">*</span>
          </div>
          <input
            type="text"
            className="input"
            placeholder="Enter address line 1"
            value={addressLine1}
            onChange={(e) => setAddressLine1(e.target.value)}
            required
          />
        </div>

        {/* Address Line 2 */}
        <div className="form-row">
          <div className="form-row-label">Address Line 2</div>
          <input
            type="text"
            className="input"
            placeholder="Enter address line 2"
            value={addressLine2}
            onChange={(e) => setAddressLine2(e.target.value)}
          />
        </div>

        {/* Pincode */}
        <div className="form-row">
          <div className="form-row-label">
            Pincode<span className="req">*</span>
          </div>
          <input
            type="text"
            maxLength={6}
            className="input"
            placeholder="Enter pincode"
            value={pincode}
            onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
            required
          />
        </div>

        {/* City */}
        <div className="form-row">
          <div className="form-row-label">
            City<span className="req">*</span>
          </div>
          <input
            type="text"
            className="input"
            placeholder="Enter city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
          />
        </div>

        {/* State */}
        <div className="form-row" style={{ marginBottom: 8 }}>
          <div className="form-row-label">
            State<span className="req">*</span>
          </div>
          <select
            className="select"
            value={stateName}
            onChange={(e) => setStateName(e.target.value)}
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

        {/* Optional Invoice & Bank Defaults */}
        <div style={{ marginTop: 14 }}>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {showAdvanced ? 'Hide Bank & Invoice Settings' : 'Bank & Invoice Settings (Optional)'}
          </button>

          {showAdvanced && (
            <div
              style={{
                marginTop: 14,
                paddingTop: 14,
                borderTop: '1px dashed var(--border)',
              }}
            >
              <div className="form-row">
                <div className="form-row-label">Invoice Prefix</div>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. INV- or leave blank for 1, 2, 3"
                  value={invoicePrefix}
                  onChange={(e) => setInvoicePrefix(e.target.value)}
                />
              </div>
              <div className="form-row">
                <div className="form-row-label">Bank Name</div>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. HDFC Bank"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              </div>
              <div className="form-row">
                <div className="form-row-label">Account No.</div>
                <input
                  type="text"
                  className="input"
                  placeholder="Bank Account Number"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                />
              </div>
              <div className="form-row">
                <div className="form-row-label">IFSC Code</div>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. HDFC0001234"
                  value={bankIfsc}
                  onChange={(e) => setBankIfsc(e.target.value)}
                />
              </div>
              <div className="form-row" style={{ marginBottom: 0 }}>
                <div className="form-row-label">Default Terms</div>
                <textarea
                  className="textarea"
                  rows={3}
                  value={termsDetail}
                  onChange={(e) => setTermsDetail(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer matching Attachment 1 */}
      <div
        style={{
          padding: '14px 28px',
          borderTop: '1px solid var(--border)',
          background: '#F9FAFB',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {company ? (
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/')}>
            <X size={15} />
            Close
          </button>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={signOut}>
            <X size={15} />
            Sign Out
          </button>
        )}

        <button type="submit" className="btn btn-primary" disabled={saving}>
          <Save size={15} />
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </form>
  );

  if (isSettingsPage) {
    return (
      <div style={{ maxWidth: 740, margin: '0 auto' }}>
        <div className="card" style={{ overflow: 'hidden' }}>{formContent}</div>

        <div
          className="card"
          style={{ marginTop: 20, borderColor: '#FECACA', overflow: 'hidden' }}
        >
          <div className="card-body">
            <h2 style={{ margin: '0 0 6px', fontSize: 15, color: 'var(--danger)', fontWeight: 700 }}>
              Danger Zone
            </h2>
            <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 13 }}>
              Permanently delete your account and all data (business profile, customers, vendors,
              products, invoices and stock). This cannot be undone.
            </p>
            {!confirmDelete ? (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={15} />
                Delete Account
              </button>
            ) : (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Type <code>DELETE</code> to confirm
                </label>
                <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    style={{ maxWidth: 220 }}
                    value={deleteText}
                    onChange={(e) => setDeleteText(e.target.value)}
                    placeholder="DELETE"
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ background: 'var(--danger)' }}
                    disabled={deleteText !== 'DELETE' || deleting}
                    onClick={handleDeleteAccount}
                  >
                    {deleting ? 'Deleting...' : 'Permanently Delete My Account'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setConfirmDelete(false);
                      setDeleteText('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="onboarding-screen">
      <div className="onboarding-modal">{formContent}</div>
    </div>
  );
}

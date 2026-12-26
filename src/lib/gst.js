// Complete list of Indian States & Union Territories with official GST state codes
export const INDIAN_STATES = [
  { code: '01', name: 'Jammu & Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra & Nagar Haveli and Daman & Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman & Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
];

export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28];

export const UOM_OPTIONS = [
  'PCS', 'NOS', 'BOX', 'KG', 'GM', 'TON', 'LTR', 'MTR', 'FT', 'INCH', 'SQFT', 'SQM', 'BAG', 'SET', 'PAIR', 'DOZ', 'HRS', 'JOB'
];

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function validateGSTIN(raw) {
  const gstin = (raw || '').trim().toUpperCase();
  if (!gstin) return { valid: false, message: 'GSTIN is required.' };
  if (gstin.length !== 15 || !GSTIN_REGEX.test(gstin)) {
    return { valid: false, message: 'Invalid GSTIN.' };
  }
  const stateCode = gstin.slice(0, 2);
  const stateObj = INDIAN_STATES.find((s) => s.code === stateCode);
  if (!stateObj) {
    return { valid: false, message: 'Invalid GSTIN state code.' };
  }
  const pan = gstin.slice(2, 12);
  return {
    valid: true,
    gstin,
    stateCode,
    stateName: stateObj.name,
    pan,
  };
}

export function getStateByName(name) {
  if (!name) return null;
  const clean = name.trim().toLowerCase();
  return INDIAN_STATES.find(
    (s) => s.name.toLowerCase() === clean || `${s.code}-${s.name}`.toLowerCase() === clean
  ) || null;
}

export function formatStateLabel(stateName, stateCode) {
  if (!stateName) return '';
  const found = getStateByName(stateName);
  const code = stateCode || found?.code || '';
  return code ? `${code}-${found?.name || stateName}` : stateName;
}

export function isIntraStateSupply(companyState, placeOfSupply) {
  if (!companyState || !placeOfSupply) return true;
  const s1 = getStateByName(companyState)?.code || companyState.trim().toLowerCase();
  const s2 = getStateByName(placeOfSupply)?.code || placeOfSupply.trim().toLowerCase();
  return s1 === s2;
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function calculateInvoiceTotals({
  items,
  companyState,
  placeOfSupply,
  discountMode = '%',
  additionalCharge = 0,
  roundOffEnabled = true,
}) {
  const intraState = isIntraStateSupply(companyState, placeOfSupply);

  let subtotal = 0;
  let totalDiscount = 0;
  let totalTaxable = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;
  let totalQty = 0;

  const computedItems = items.map((item, idx) => {
    const qty = Math.max(0, Number(item.qty) || 0);
    const price = Math.max(0, Number(item.price) || 0);
    const discountVal = Math.max(0, Number(item.discount) || 0);
    const taxRate = Math.max(0, Number(item.tax_rate) || 0);

    const gross = round2(qty * price);
    let discountAmount = 0;
    if (discountMode === '%') {
      discountAmount = round2((gross * Math.min(discountVal, 100)) / 100);
    } else {
      discountAmount = round2(Math.min(discountVal, gross));
    }

    const taxableAmount = round2(Math.max(0, gross - discountAmount));
    const taxAmount = round2((taxableAmount * taxRate) / 100);

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (intraState) {
      cgstAmount = round2(taxAmount / 2);
      sgstAmount = round2(taxAmount - cgstAmount);
    } else {
      igstAmount = taxAmount;
    }

    const totalAmount = round2(taxableAmount + cgstAmount + sgstAmount + igstAmount);

    subtotal = round2(subtotal + gross);
    totalDiscount = round2(totalDiscount + discountAmount);
    totalTaxable = round2(totalTaxable + taxableAmount);
    cgstTotal = round2(cgstTotal + cgstAmount);
    sgstTotal = round2(sgstTotal + sgstAmount);
    igstTotal = round2(igstTotal + igstAmount);
    totalQty = round2(totalQty + qty);

    return {
      ...item,
      sr_no: idx + 1,
      qty,
      price,
      discount: discountVal,
      discount_type: discountMode,
      discount_amount: discountAmount,
      taxable_amount: taxableAmount,
      tax_rate: taxRate,
      cgst_amount: cgstAmount,
      sgst_amount: sgstAmount,
      igst_amount: igstAmount,
      total_amount: totalAmount,
    };
  });

  const addCharge = round2(Math.max(0, Number(additionalCharge) || 0));
  const finalTaxable = round2(totalTaxable + addCharge);
  const totalTax = round2(cgstTotal + sgstTotal + igstTotal);
  const preRoundTotal = round2(finalTaxable + totalTax);

  let grandTotal = preRoundTotal;
  let roundOff = 0;
  if (roundOffEnabled) {
    grandTotal = Math.round(preRoundTotal);
    roundOff = round2(grandTotal - preRoundTotal);
  }

  return {
    intraState,
    items: computedItems,
    totalQty,
    subtotal,
    totalDiscount,
    itemsTaxable: totalTaxable,
    additionalCharge: addCharge,
    totalTaxable: finalTaxable,
    cgstTotal,
    sgstTotal,
    igstTotal,
    totalTax,
    roundOff,
    grandTotal,
  };
}

/**
 * Computes the next running invoice/bill number (1, 2, 3...) based ONLY on
 * currently existing active records so deleted invoice numbers are never counted.
 */
export function computeNextRunningNumber(rawValues = []) {
  const used = new Set();
  rawValues.forEach((val) => {
    if (typeof val === 'number' && Number.isInteger(val) && val > 0) {
      used.add(val);
    } else if (val !== null && val !== undefined) {
      const m = /(\d+)\s*$/.exec(String(val).trim());
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > 0) used.add(n);
      }
    }
  });
  let next = 1;
  while (used.has(next)) {
    next += 1;
  }
  return next;
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function getLocalISODate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatDateDDMMYYYY(dateStr) {
  if (!dateStr) return '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

import React, { useMemo } from 'react';
import { Phone, Mail } from 'lucide-react';
import {
  formatINR,
  formatDateDDMMYYYY,
  formatStateLabel,
  isIntraStateSupply,
  round2,
} from '../lib/gst';
import { amountToIndianWords } from '../lib/numberToWords';

/**
 * Replicates Attachment 8 (PKG Constructions Tax Invoice) in Teal Blue (#0F8B8D) accent!
 */
export default function InvoiceTemplate({
  company,
  invoice,
  items = [],
  docType = 'sales',
  embedded = false,
}) {
  const isPurchase = docType === 'purchase';
  const partyName = isPurchase ? invoice?.vendor_name : invoice?.customer_name;
  const partyAddress = isPurchase ? invoice?.vendor_address : invoice?.customer_address;
  const partyGstin = isPurchase ? invoice?.vendor_gstin : invoice?.customer_gstin;
  const partyPhone = isPurchase ? invoice?.vendor_phone : invoice?.customer_phone;
  const partyEmail =
    invoice?.party?.email ||
    (isPurchase ? invoice?.vendor_email : invoice?.customer_email) ||
    '';
  const docNumber = isPurchase ? invoice?.bill_no : invoice?.invoice_no_full;
  const settledAmount = isPurchase ? invoice?.paid_amount : invoice?.received_amount;
  const intraState = useMemo(
    () => isIntraStateSupply(company?.state, invoice?.place_of_supply),
    [company?.state, invoice?.place_of_supply]
  );

  // Group tax slabs by rate just like Attachment 8 (SGST@6%, CGST@6%, SGST@9%, CGST@9%, or IGST@18%)
  const taxBreakdownRows = useMemo(() => {
    const map = new Map();
    items.forEach((it) => {
      const rate = Number(it.tax_rate) || 0;
      if (rate <= 0) return;
      const entry = map.get(rate) || { rate, cgst: 0, sgst: 0, igst: 0 };
      entry.cgst = round2(entry.cgst + (Number(it.cgst_amount) || 0));
      entry.sgst = round2(entry.sgst + (Number(it.sgst_amount) || 0));
      entry.igst = round2(entry.igst + (Number(it.igst_amount) || 0));
      map.set(rate, entry);
    });

    const sorted = Array.from(map.values()).sort((a, b) => a.rate - b.rate);
    const rows = [];
    sorted.forEach((g) => {
      if (intraState) {
        const half = g.rate / 2;
        rows.push({ label: `SGST@${half}%`, amount: g.sgst });
        rows.push({ label: `CGST@${half}%`, amount: g.cgst });
      } else {
        rows.push({ label: `IGST@${g.rate}%`, amount: g.igst });
      }
    });
    return rows;
  }, [items, intraState]);

  const totalQty = useMemo(
    () => round2(items.reduce((sum, i) => sum + (Number(i.qty) || 0), 0)),
    [items]
  );

  const itemsTotalTax = useMemo(
    () =>
      round2(
        items.reduce(
          (sum, i) =>
            sum +
            (Number(i.cgst_amount) || 0) +
            (Number(i.sgst_amount) || 0) +
            (Number(i.igst_amount) || 0),
          0
        )
      ),
    [items]
  );

  const itemsTotalAmount = useMemo(
    () => round2(items.reduce((sum, i) => sum + (Number(i.total_amount) || 0), 0)),
    [items]
  );

  const companyStateDisplay = formatStateLabel(company?.state, company?.state_code);
  const companyAddress = [
    company?.address_line1,
    company?.address_line2,
    company?.city,
    company?.pincode,
  ]
    .filter(Boolean)
    .join(', ');
  const TEAL = '#0F8B8D';
  const DARK_SLATE = '#1B2832';
  const BORDER = '#52525B';

  return (
    <div
      id={embedded ? undefined : 'invoice-a4-sheet'}
      className="printable-invoice-shell"
      style={{
        width: '210mm',
        minHeight: embedded ? '282mm' : '285mm',
        maxWidth: '100%',
        margin: '0 auto',
        backgroundColor: '#FFFFFF',
        color: '#111827',
        padding: '22px 26px 32px',
        fontFamily: "'Inter', Arial, sans-serif",
        boxShadow: embedded ? 'none' : '0 6px 24px rgba(15, 23, 42, 0.08)',
        border: embedded ? 'none' : '1px solid #E5E7EB',
      }}
    >
      {/* Top Curved Geometric Header matching Attachment 8 in Teal Blue */}
      <div
        style={{
          position: 'relative',
          minHeight: 164,
          marginBottom: 18,
        }}
      >
        {/* Dark Left Block with bottom-right curve */}
        <div
          style={{
            width: '60%',
            minHeight: 162,
            backgroundColor: DARK_SLATE,
            color: '#FFFFFF',
            borderBottomRightRadius: 68,
            padding: '18px 28px 20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            {company?.logo_url ? (
              <img
                src={company.logo_url}
                alt={company.company_name}
                crossOrigin="anonymous"
                style={{
                  maxHeight: 82,
                  maxWidth: 215,
                  objectFit: 'contain',
                  display: 'block',
                  background: 'transparent',
                }}
              />
            ) : (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: 36,
                  padding: '0 12px',
                  borderRadius: 8,
                  backgroundColor: TEAL,
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: 16,
                  letterSpacing: '0.04em',
                }}
              >
                {(company?.company_name || 'BILLER')
                  .split(' ')
                  .map((w) => w[0])
                  .slice(0, 3)
                  .join('')
                  .toUpperCase()}
              </div>
            )}
          </div>

          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 23, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.2 }}>
              {company?.company_name || 'Your Company Name'}
            </div>
            {company?.gstin && (
              <div style={{ fontSize: 12, color: '#D1D5DB', marginTop: 6 }}>
                GSTIN: {company.gstin}
              </div>
            )}
            {companyAddress && (
              <div style={{ fontSize: 12, color: '#D1D5DB', marginTop: 2, lineHeight: 1.4 }}>
                {companyAddress}
              </div>
            )}
            {companyStateDisplay && (
              <div style={{ fontSize: 12, color: '#D1D5DB', marginTop: 2 }}>
                State: {companyStateDisplay}
              </div>
            )}
          </div>
        </div>

        {/* Teal Right Curved Ribbon overlapping top */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '66%',
            height: 78,
            backgroundColor: TEAL,
            borderBottomLeftRadius: 68,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: 5,
            padding: '0 28px',
            color: '#FFFFFF',
          }}
        >
          {company?.phone && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13.5, fontWeight: 500 }}>
              <Phone size={15} fill="#FFFFFF" />
              <span style={{ opacity: 0.65 }}>|</span>
              <span>{company.phone}</span>
            </div>
          )}
          {company?.email && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, fontWeight: 500 }}>
              <Mail size={14} />
              <span style={{ opacity: 0.65 }}>|</span>
              <span>{company.email}</span>
            </div>
          )}
        </div>

        {/* "Tax Invoice" Title under the right Teal Ribbon */}
        <div
          style={{
            position: 'absolute',
            right: 0,
            bottom: 4,
            width: '37%',
            paddingLeft: 12,
          }}
        >
          <div style={{ fontSize: 28, fontWeight: 500, color: '#111827', letterSpacing: '-0.02em' }}>
            {isPurchase
              ? 'Purchase Bill'
              : invoice?.invoice_type === 'Bill of Supply'
              ? 'Bill of Supply'
              : 'Tax Invoice'}
          </div>
        </div>
      </div>

      {/* Bill To + Invoice Meta Row */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: 16,
          gap: 24,
        }}
      >
        <div style={{ flex: 1 }}>
          <div style={{ color: TEAL, fontSize: 14.5, fontWeight: 600, marginBottom: 4 }}>
            {isPurchase ? 'Vendor:' : 'Bill To:'}
          </div>
          <div style={{ fontSize: 21, fontWeight: 800, color: '#000000', lineHeight: 1.25 }}>
            {partyName}
          </div>
          {partyAddress && (
            <div style={{ fontSize: 12, color: '#374151', marginTop: 4, maxWidth: 340 }}>
              {partyAddress}
            </div>
          )}
          {partyGstin && (
            <div style={{ fontSize: 12, color: '#111827', marginTop: 3, fontWeight: 600 }}>
              GSTIN: {partyGstin}
            </div>
          )}
          {partyPhone && (
            <div style={{ fontSize: 12, color: '#374151', marginTop: 2 }}>
              Phone: {partyPhone}
            </div>
          )}
          {partyEmail && (
            <div style={{ fontSize: 12, color: '#374151', marginTop: 2 }}>
              Email: {partyEmail}
            </div>
          )}
        </div>

        <div style={{ width: '37%', paddingLeft: 12, fontSize: 13 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '115px 1fr', marginBottom: 6 }}>
            <strong style={{ color: '#111827' }}>{isPurchase ? 'Bill No.:' : 'Invoice No.:'}</strong>
            <span>{docNumber}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '115px 1fr', marginBottom: 6 }}>
            <strong style={{ color: '#111827' }}>Date:</strong>
            <span>{formatDateDDMMYYYY(invoice?.invoice_date)}</span>
          </div>
          {invoice?.place_of_supply && (
            <div style={{ display: 'grid', gridTemplateColumns: '115px 1fr' }}>
              <strong style={{ color: '#111827' }}>Place of Supply:</strong>
              <span>{invoice.place_of_supply}</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Items Table with Teal Header & Teal Total Row */}
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: 12.5,
        }}
      >
        <thead>
          <tr style={{ backgroundColor: TEAL, color: '#FFFFFF' }}>
            <th
              style={{
                padding: '9px 8px',
                textAlign: 'left',
                fontWeight: 700,
                width: '5%',
                borderTopLeftRadius: 12,
                borderRight: '1px solid rgba(255,255,255,0.3)',
              }}
            >
              #
            </th>
            <th
              style={{
                padding: '9px 10px',
                textAlign: 'left',
                fontWeight: 700,
                width: '31%',
                borderRight: '1px solid rgba(255,255,255,0.3)',
              }}
            >
              Item name
            </th>
            <th
              style={{
                padding: '9px 8px',
                textAlign: 'left',
                fontWeight: 700,
                width: '12%',
                borderRight: '1px solid rgba(255,255,255,0.3)',
              }}
            >
              HSN/ SAC
            </th>
            <th
              style={{
                padding: '9px 8px',
                textAlign: 'right',
                fontWeight: 700,
                width: '12%',
                borderRight: '1px solid rgba(255,255,255,0.3)',
              }}
            >
              Quantity
            </th>
            <th
              style={{
                padding: '9px 8px',
                textAlign: 'right',
                fontWeight: 700,
                width: '13%',
                borderRight: '1px solid rgba(255,255,255,0.3)',
              }}
            >
              Price/ Unit
            </th>
            <th
              style={{
                padding: '9px 8px',
                textAlign: 'right',
                fontWeight: 700,
                width: '14%',
                borderRight: '1px solid rgba(255,255,255,0.3)',
              }}
            >
              GST
            </th>
            <th
              style={{
                padding: '9px 10px',
                textAlign: 'right',
                fontWeight: 700,
                width: '13%',
                borderTopRightRadius: 12,
              }}
            >
              Amount
            </th>
          </tr>
        </thead>

        <tbody>
          {items.map((item, idx) => {
            const itemGst = round2(
              (Number(item.cgst_amount) || 0) +
                (Number(item.sgst_amount) || 0) +
                (Number(item.igst_amount) || 0)
            );
            const rateNum = Number(item.tax_rate) || 0;
            return (
              <tr key={item.id || idx}>
                <td style={{ border: `1px solid ${BORDER}`, padding: '8px' }}>{idx + 1}</td>
                <td style={{ border: `1px solid ${BORDER}`, padding: '8px 10px' }}>
                  <div style={{ fontWeight: 700, color: '#000000' }}>{item.product_name}</div>
                  {item.item_note && (
                    <div style={{ fontSize: 11, color: '#4B5563', marginTop: 2 }}>
                      {item.item_note}
                    </div>
                  )}
                </td>
                <td style={{ border: `1px solid ${BORDER}`, padding: '8px' }}>
                  {item.hsn_sac || ''}
                </td>
                <td style={{ border: `1px solid ${BORDER}`, padding: '8px', textAlign: 'right' }}>
                  {Number(item.qty)}
                </td>
                <td style={{ border: `1px solid ${BORDER}`, padding: '8px', textAlign: 'right' }}>
                  ₹ {formatINR(item.price)}
                </td>
                <td style={{ border: `1px solid ${BORDER}`, padding: '8px', textAlign: 'right' }}>
                  ₹ {formatINR(itemGst)} ({rateNum}%)
                </td>
                <td style={{ border: `1px solid ${BORDER}`, padding: '8px 10px', textAlign: 'right' }}>
                  ₹ {formatINR(item.total_amount)}
                </td>
              </tr>
            );
          })}

          {/* Solid Teal Table Total Bar */}
          <tr style={{ backgroundColor: TEAL, color: '#FFFFFF', fontWeight: 700 }}>
            <td style={{ border: `1px solid ${BORDER}`, padding: '8px' }}></td>
            <td style={{ border: `1px solid ${BORDER}`, padding: '8px 10px' }}>Total</td>
            <td style={{ border: `1px solid ${BORDER}`, padding: '8px' }}></td>
            <td style={{ border: `1px solid ${BORDER}`, padding: '8px', textAlign: 'right' }}>
              {totalQty}
            </td>
            <td style={{ border: `1px solid ${BORDER}`, padding: '8px' }}></td>
            <td style={{ border: `1px solid ${BORDER}`, padding: '8px', textAlign: 'right' }}>
              ₹ {formatINR(itemsTotalTax)}
            </td>
            <td style={{ border: `1px solid ${BORDER}`, padding: '8px 10px', textAlign: 'right' }}>
              ₹ {formatINR(itemsTotalAmount)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Bottom Split: Left = Amount in Words & Signatory | Right = Connected Tax Summary Table */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'stretch' }}>
        {/* Left 60% */}
        <div
          style={{
            width: '60%',
            paddingTop: 18,
            paddingRight: 24,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ color: TEAL, fontSize: 15.5, fontWeight: 600, marginBottom: 6 }}>
              Invoice Amount In Words
            </div>
            <div style={{ fontSize: 12.5, color: '#111827', lineHeight: 1.45 }}>
              {amountToIndianWords(invoice?.grand_total || 0)}
            </div>

            {invoice?.show_bank_details && company?.bank_name && (
              <div
                style={{
                  marginTop: 16,
                  padding: '8px 10px',
                  border: '1px solid #E5E7EB',
                  borderRadius: 6,
                  fontSize: 11.5,
                  color: '#374151',
                }}
              >
                <strong style={{ color: '#111827' }}>Bank Details:</strong> {company.bank_name}
                {company.bank_account_no ? ` · A/C: ${company.bank_account_no}` : ''}
                {company.bank_ifsc ? ` · IFSC: ${company.bank_ifsc}` : ''}
              </div>
            )}

            {invoice?.terms_detail && (
              <div style={{ marginTop: 14, fontSize: 11, color: '#4B5563', whiteSpace: 'pre-line' }}>
                <strong style={{ color: '#111827' }}>
                  {invoice.terms_title || 'Terms & Conditions'}:
                </strong>
                {'\n'}
                {invoice.terms_detail}
              </div>
            )}
          </div>

          <div style={{ marginTop: 32, width: 210 }}>
            <div style={{ fontSize: 12.5, color: '#111827', marginBottom: 46, textAlign: 'center' }}>
              For : {company?.company_name}
            </div>
            <div
              style={{
                borderTop: '1px solid #D1D5DB',
                paddingTop: 6,
                textAlign: 'center',
                fontWeight: 700,
                fontSize: 13.5,
                color: '#000000',
              }}
            >
              Authorized Signatory
            </div>
          </div>
        </div>

        {/* Right 40% Summary Box matching Attachment 8 */}
        <div style={{ width: '40%' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 12.5,
            }}
          >
            <tbody>
              <tr>
                <td
                  style={{
                    borderLeft: `1px solid ${BORDER}`,
                    borderRight: `1px solid ${BORDER}`,
                    borderBottom: `1px solid ${BORDER}`,
                    padding: '7px 10px',
                  }}
                >
                  Sub Total
                </td>
                <td
                  style={{
                    borderRight: `1px solid ${BORDER}`,
                    borderBottom: `1px solid ${BORDER}`,
                    padding: '7px 10px',
                    textAlign: 'right',
                  }}
                >
                  ₹ {formatINR(round2((Number(invoice?.total_taxable) || 0) - (Number(invoice?.additional_charge) || 0)))}
                </td>
              </tr>

              {Number(invoice?.additional_charge) > 0 && (
                <tr>
                  <td
                    style={{
                      borderLeft: `1px solid ${BORDER}`,
                      borderRight: `1px solid ${BORDER}`,
                      borderBottom: `1px solid ${BORDER}`,
                      padding: '7px 10px',
                    }}
                  >
                    {invoice.additional_charge_label || 'Additional Charge'}
                  </td>
                  <td
                    style={{
                      borderRight: `1px solid ${BORDER}`,
                      borderBottom: `1px solid ${BORDER}`,
                      padding: '7px 10px',
                      textAlign: 'right',
                    }}
                  >
                    ₹ {formatINR(invoice.additional_charge)}
                  </td>
                </tr>
              )}

              {taxBreakdownRows.map((tr) => (
                <tr key={tr.label}>
                  <td
                    style={{
                      borderLeft: `1px solid ${BORDER}`,
                      borderRight: `1px solid ${BORDER}`,
                      borderBottom: `1px solid ${BORDER}`,
                      padding: '7px 10px',
                    }}
                  >
                    {tr.label}
                  </td>
                  <td
                    style={{
                      borderRight: `1px solid ${BORDER}`,
                      borderBottom: `1px solid ${BORDER}`,
                      padding: '7px 10px',
                      textAlign: 'right',
                    }}
                  >
                    ₹ {formatINR(tr.amount)}
                  </td>
                </tr>
              ))}

              {Number(invoice?.round_off) !== 0 && (
                <tr>
                  <td
                    style={{
                      borderLeft: `1px solid ${BORDER}`,
                      borderRight: `1px solid ${BORDER}`,
                      borderBottom: `1px solid ${BORDER}`,
                      padding: '7px 10px',
                    }}
                  >
                    Round Off
                  </td>
                  <td
                    style={{
                      borderRight: `1px solid ${BORDER}`,
                      borderBottom: `1px solid ${BORDER}`,
                      padding: '7px 10px',
                      textAlign: 'right',
                    }}
                  >
                    {Number(invoice?.round_off) > 0 ? '+' : '-'}₹ {formatINR(Math.abs(Number(invoice?.round_off) || 0))}
                  </td>
                </tr>
              )}

              {/* Solid Teal Grand Total Row */}
              <tr style={{ backgroundColor: TEAL, color: '#FFFFFF', fontWeight: 700 }}>
                <td
                  style={{
                    borderLeft: `1px solid ${BORDER}`,
                    borderRight: `1px solid ${BORDER}`,
                    borderBottom: `1px solid ${BORDER}`,
                    padding: '9px 10px',
                  }}
                >
                  Total
                </td>
                <td
                  style={{
                    borderRight: `1px solid ${BORDER}`,
                    borderBottom: `1px solid ${BORDER}`,
                    padding: '9px 10px',
                    textAlign: 'right',
                  }}
                >
                  ₹ {formatINR(invoice?.grand_total)}
                </td>
              </tr>

              <tr>
                <td
                  style={{
                    borderLeft: `1px solid ${BORDER}`,
                    borderRight: `1px solid ${BORDER}`,
                    borderBottom: `1px solid ${BORDER}`,
                    padding: '7px 10px',
                  }}
                >
                  {isPurchase ? 'Paid' : 'Received'}
                </td>
                <td
                  style={{
                    borderRight: `1px solid ${BORDER}`,
                    borderBottom: `1px solid ${BORDER}`,
                    padding: '7px 10px',
                    textAlign: 'right',
                  }}
                >
                  ₹ {formatINR(settledAmount)}
                </td>
              </tr>

              <tr>
                <td
                  style={{
                    borderLeft: `1px solid ${BORDER}`,
                    borderRight: `1px solid ${BORDER}`,
                    borderBottom: `1px solid ${BORDER}`,
                    padding: '7px 10px',
                  }}
                >
                  Balance
                </td>
                <td
                  style={{
                    borderRight: `1px solid ${BORDER}`,
                    borderBottom: `1px solid ${BORDER}`,
                    padding: '7px 10px',
                    textAlign: 'right',
                  }}
                >
                  ₹ {formatINR(invoice?.balance_amount)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

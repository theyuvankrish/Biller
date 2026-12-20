const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];

const TENS = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety',
];

function twoDigitWords(n) {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]} ${ONES[one]}` : TENS[ten];
}

function integerToIndianWords(num) {
  if (num === 0) return 'Zero';

  let n = Math.floor(Math.abs(num));
  const parts = [];

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  if (crore > 0) {
    parts.push(`${integerToIndianWords(crore)} Crore`);
  }

  const lakh = Math.floor(n / 100000);
  n %= 100000;
  if (lakh > 0) {
    parts.push(`${twoDigitWords(lakh)} Lakh`);
  }

  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand > 0) {
    parts.push(`${twoDigitWords(thousand)} Thousand`);
  }

  const hundred = Math.floor(n / 100);
  n %= 100;
  if (hundred > 0) {
    parts.push(`${ONES[hundred]} Hundred`);
  }

  if (n > 0) {
    parts.push(twoDigitWords(n));
  }

  return parts.join(' ').trim();
}

/**
 * Converts a number like 1672.24 into:
 * "One Thousand Six Hundred Seventy Two Rupees and Twenty Four Paisa only"
 */
export function amountToIndianWords(amount) {
  const clean = Math.max(0, Number(amount) || 0);
  const totalPaise = Math.round(clean * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paisa = totalPaise % 100;

  if (rupees === 0 && paisa === 0) {
    return 'Zero Rupees only';
  }

  const rupeeText = `${integerToIndianWords(rupees)} Rupees`;
  if (paisa > 0) {
    return `${rupeeText} and ${twoDigitWords(paisa)} Paisa only`;
  }
  return `${rupeeText} only`;
}

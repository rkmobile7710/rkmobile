const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function words(n) {
  if (n < 20) return ONES[n]
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim()
  for (const [size, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']])
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim()
}

export function amountInWords(amount) {
  const paise = Math.round(amount * 100), r = Math.floor(paise / 100), p = paise % 100
  return `Rupees ${words(r) || 'Zero'}${p ? ` and ${words(p)} Paise` : ''} Only`
}

export const billTotal = (items) => items.reduce((s, i) => s + Math.round(i.qty * i.rate * 100), 0) / 100

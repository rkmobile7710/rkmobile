import { amountInWords, billTotal } from '../../lib/bill.js'

const NAVY = '#121a2a', GOLD = '#d4a436', CREAM = '#f6f3ea', LINE = '#e6e0ce', GREY = '#6b7280'
const money = (n) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const T = ({ x, y, size = 9, fill = NAVY, bold, anchor, children, ...rest }) => (
  <text x={x} y={y} fontSize={size} fill={fill} fontWeight={bold ? 700 : 400} textAnchor={anchor} {...rest}>{children}</text>
)
const Box = ({ x, y, w, label, value }) => (
  <g><rect x={x} y={y} width={w} height="33" rx="8" fill={CREAM} />
    <T x={x + 10} y={y + 10} size={6.5} fill={GREY} bold>{label}</T><T x={x + 10} y={y + 25} size={10}>{value}</T></g>
)

// Same layout as the shop's printed bill, on an A4-shaped canvas.
export default function BillSheet({ bill }) {
  const d = bill.data, total = billTotal(d.items), advance = Number(d.advance) || 0
  const text = amountInWords(total), cut = text.length > 52 ? text.lastIndexOf(' ', 52) : text.length
  return (
    <svg viewBox="0 0 579 819" width="100%" fontFamily="Arial, Helvetica, sans-serif" role="img" aria-label={`Bill ${bill.bill_no}`}>
      <rect width="579" height="819" fill="#fff" />
      <path d="M0 0H579V128L0 171Z" fill={NAVY} /><path d="M0 171L579 128V136L0 180Z" fill={GOLD} />
      <g fill="none" stroke={GOLD} strokeWidth="2.5"><rect x="35" y="26" width="57" height="94" rx="11" /><path d="M55 36H72" /><circle cx="63" cy="109" r="3.5" /></g>
      <T x={63} y={80} size={24} fill="#fff" bold anchor="middle">RK</T>
      <T x={110} y={69} size={36} fill="#fff" bold>RK <tspan fill={GOLD}>MOBILE</tspan></T>
      <T x={113} y={91} size={11.5} fill="#fff" bold>Pro. Rahul Kumar Gupta</T>
      <T x={113} y={107} size={9.5} fill="#fff">Dumderva, Reotipur, Ghazipur (232328)</T>
      <T x={546} y={47} size={7.5} fill={GOLD} bold anchor="end">CALL US</T>
      <T x={546} y={65} size={11.5} fill="#fff" bold anchor="end">7380647710</T>
      <T x={546} y={81} size={11.5} fill="#fff" bold anchor="end">9250013700</T>

      <T x={33} y={211} size={19} bold>INVOICE</T><rect x="33" y="219" width="41" height="3" fill={GOLD} />
      <Box x={261} y={192} w={133} label="BILL NO." value={bill.bill_no} />
      <Box x={404} y={192} w={142} label="DATE" value={new Date(bill.created_at).toLocaleDateString('en-IN')} />
      <Box x={33} y={236} w={317} label="CUSTOMER NAME" value={d.name} />
      <Box x={360} y={236} w={186} label="MOBILE" value={d.mobile} />
      <Box x={33} y={277} w={513} label="ADDRESS" value={d.address} />
      <Box x={33} y={318} w={220} label="MODEL" value={d.model} />
      <Box x={263} y={318} w={283} label="IMEI NO." value={d.imei} />

      <rect x="33" y="367" width="513" height="27" rx="8" fill={NAVY} />
      {[['#', 52], ['DESCRIPTION', 192], ['QTY', 335], ['RATE', 401], ['AMOUNT', 495]].map(([h, x]) => <T key={h} x={x} y={384} fill={GOLD} bold anchor="middle">{h}</T>)}
      {Array.from({ length: 9 }, (_, n) => {
        const y = 397 + n * 24.3, i = d.items[n]
        return (<g key={n}>
          {n % 2 === 1 && <rect x="33" y={y} width="513" height="24.3" fill={CREAM} />}
          <path d={`M33 ${y + 24.3}H546 M72 ${y}v24.3 M313 ${y}v24.3 M359 ${y}v24.3 M445 ${y}v24.3`} stroke={LINE} fill="none" />
          {i && <><T x={52} y={y + 16} anchor="middle">{n + 1}</T><T x={79} y={y + 16}>{i.name}</T><T x={335} y={y + 16} anchor="middle">{i.qty}</T>
            <T x={438} y={y + 16} anchor="end">{money(i.rate)}</T><T x={539} y={y + 16} anchor="end">{money(i.qty * i.rate)}</T></>}
        </g>)
      })}

      <T x={33} y={642} size={7.5} fill={GREY} bold>AMOUNT IN WORDS</T>
      <path d="M33 670H337 M33 697H337" stroke={LINE} />
      <T x={33} y={664}>{text.slice(0, cut)}</T><T x={33} y={691}>{text.slice(cut).trim()}</T>
      <rect x="355" y="623" width="191" height="34" rx="8" fill={GOLD} />
      <T x={367} y={644} size={13} bold>TOTAL</T><T x={536} y={644} size={13} bold anchor="end">₹ {money(total)}</T>
      {[['Advance', advance, 664], ['Balance', total - advance, 695]].map(([l, v, y]) => (
        <g key={l}><rect x="355" y={y} width="191" height="27" rx="8" fill={CREAM} /><T x={367} y={y + 17} bold>{l}</T><T x={536} y={y + 17} anchor="end">₹ {money(v)}</T></g>))}
      <path d="M33 736H184 M395 736H546" stroke={NAVY} />
      <T x={108} y={749} fill={GREY} anchor="middle">Customer Signature</T><T x={470} y={749} fill={GREY} anchor="middle">For RK Mobile</T>
      <path d="M0 790L579 771V819H0Z" fill={GOLD} /><path d="M0 797L579 778V819H0Z" fill={NAVY} />
      <T x={289} y={808} size={10} fill={GOLD} bold anchor="middle" fontStyle="italic">Thank you for shopping with us!</T>
    </svg>
  )
}

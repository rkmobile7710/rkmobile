import { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Pencil, Trash2, X, Star, PackageSearch } from 'lucide-react'
import { usePaged } from '../../hooks/usePaged.js'
import Pagination from '../../components/Pagination.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, ConfirmDialog, Field, Section, Toggle, TableWrap, Th, Td, Empty, ImageUploader, SearchInput, SummaryStrip, Pill, StockPill, Busy } from '../components/ui.jsx'
import PhotoAdd, { describePhoto, detailsFrom } from '../components/PhotoAdd.jsx'
import ImageBox from '../../components/ImageBox.jsx'
import { formatPrice, discountPct } from '../../lib/utils.js'
import { LOW_STOCK } from '../../lib/constants.js'

const blank = { name: '', category: '', description: '', price: '', mrp: '', stock: '', brand: '', sku: '', specList: [{ k: '', v: '' }], images: [], featured: false, published: true }
const FORM_ID = 'product-form'
const snapshot = (f) => JSON.stringify({ ...f, images: f.images.map((i) => i.id || i.name) })

function ProductForm({ initial, onClose }) {
  const { categories, products, saveProduct, notify } = useAdmin()
  const [f, setF] = useState(initial); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false); const [discard, setDiscard] = useState(false)
  const [start] = useState(() => snapshot(initial))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const [reading, setReading] = useState(false)
  // A new photo on a product without a name fills the empty boxes. Typed values are never overwritten.
  const addImages = async (images) => {
    setF((v) => ({ ...v, images }))
    const file = images.find((i) => i.file)?.file
    if (f.id || f.name.trim() || reading || !file) return
    setReading(true)
    try {
      const { out } = await describePhoto(file, products, categories)
      const d = detailsFrom(out, categories)
      if (!d.name) notify('Could not read details from this photo. Take a closer photo of the box.', 'err')
      setF((v) => ({ ...v, name: v.name || d.name, brand: v.brand || d.brand, description: v.description || d.description,
        category: v.category || d.category, mrp: v.mrp || d.mrp, sku: v.sku || `RK-${Date.now().toString(36).toUpperCase()}`,
        specList: v.specList.some((s) => s.k) || !d.specList.length ? v.specList : d.specList }))
    } catch (e) { notify(e.message, 'err') }
    setReading(false)
  }
  const setSpec = (i, k, v) => setF({ ...f, specList: f.specList.map((s, n) => (n === i ? { ...s, [k]: v } : s)) })
  const tryClose = () => ((snapshot(f) !== start || f.images.some((i) => i.file)) && !busy ? setDiscard(true) : onClose())
  const price = Number(f.price), mrp = Number(f.mrp)
  const off = price > 0 && mrp > price ? discountPct(price, mrp) : 0
  const submit = async (e) => {
    e.preventDefault(); const er = {}; const stock = Number(f.stock)
    if (f.name.trim().length < 3) er.name = 'Name must be at least 3 characters'
    if (!f.category) er.category = 'Select a category'
    if (!(price > 0)) er.price = 'Enter a price above 0'
    if (!(mrp >= price) || !(mrp > 0)) er.mrp = 'MRP must be at least the selling price'
    if (!Number.isInteger(stock) || stock < 0 || f.stock === '') er.stock = 'Enter a whole number, 0 or more'
    if (!f.sku.trim()) er.sku = 'SKU is required'
    else if (products.some((p) => p.sku.toLowerCase() === f.sku.trim().toLowerCase() && p.id !== f.id)) er.sku = 'This SKU already exists'
    if (f.description.length > 5000) er.description = 'Description is too long (max 5000 characters)'
    setErr(er); if (Object.keys(er).length) return notify('Please fix the highlighted fields', 'err')
    const specList = f.specList.filter((s) => s.k.trim() && s.v.trim())
    setBusy(true)
    const done = await saveProduct({ id: f.id, name: f.name, category: f.category, brand: f.brand, description: f.description, sku: f.sku, price, mrp, stock,
      specs: Object.fromEntries(specList.map((s) => [s.k.trim(), s.v.trim()])), featured: f.featured, published: f.published, images: f.images })
    setBusy(false)
    if (done) { notify(f.id ? 'Product updated' : 'Product added'); onClose() }
  }
  return (
    <Modal wide title={f.id ? 'Edit Product' : 'Add Product'} subtitle={f.id ? f.sku : 'Fill in the details. Fields marked * are required.'} onClose={tryClose}
      footer={<><button type="button" className="btn btn-outline" onClick={tryClose}>Cancel</button>
        <button type="submit" form={FORM_ID} className="btn btn-primary" disabled={busy || reading}><Busy on={busy}>{f.id ? 'Save changes' : 'Add product'}</Busy></button></>}>
      <form id={FORM_ID} onSubmit={submit} noValidate className="space-y-4">
        <Section title="Basic information">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field className="sm:col-span-2" label="Product name *" error={err.name}><input className="input" value={f.name} onChange={set('name')} /></Field>
            <Field label="Category *" error={err.category}><select className="input" value={f.category} onChange={set('category')}><option value="">Select…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Brand"><input className="input" value={f.brand} onChange={set('brand')} /></Field>
            <Field label="SKU *" error={err.sku}><input className="input" value={f.sku} onChange={set('sku')} /></Field>
            <Field className="sm:col-span-2" label="Description" error={err.description} hint={`${f.description.length} / 5000 characters`}><textarea rows={3} className="input" value={f.description} onChange={set('description')} /></Field>
          </div>
        </Section>
        <Section title="Price and stock">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Selling price (₹) *" error={err.price}><input type="number" min="0" step="0.01" className="input" value={f.price} onChange={set('price')} /></Field>
            <Field label="MRP (₹) *" error={err.mrp}><input type="number" min="0" step="0.01" className="input" value={f.mrp} onChange={set('mrp')} /></Field>
            <Field label="Stock quantity *" error={err.stock} hint={f.stock !== '' && Number(f.stock) <= LOW_STOCK && Number(f.stock) >= 0 ? (Number(f.stock) === 0 ? 'Will show as out of stock' : 'Will show as low stock') : undefined}><input type="number" min="0" step="1" className="input" value={f.stock} onChange={set('stock')} /></Field>
          </div>
          {off > 0 && <p data-testid="discount-preview" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-green-50 px-3 py-1.5 text-sm text-green-800">Customers see <b>{formatPrice(price)}</b> <s className="text-green-700/70">{formatPrice(mrp)}</s> <b>{off}% off</b></p>}
        </Section>
        <Section title="Specifications" hint="Shown as a table on the product page. Empty rows are ignored.">
          {f.specList.map((s, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <input aria-label="Spec name" placeholder="e.g. Battery" className="input" value={s.k} onChange={(e) => setSpec(i, 'k', e.target.value)} />
              <input aria-label="Spec value" placeholder="e.g. 5000 mAh" className="input" value={s.v} onChange={(e) => setSpec(i, 'v', e.target.value)} />
              <button type="button" aria-label="Remove spec" className="rounded-lg px-2 text-slate-500 hover:bg-red-50 hover:text-red-500" onClick={() => setF({ ...f, specList: f.specList.filter((_, n) => n !== i) })}><X size={16} /></button>
            </div>))}
          <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => setF({ ...f, specList: [...f.specList, { k: '', v: '' }] })}>+ Add specification</button>
        </Section>
        <Section title="Product images"><ImageUploader images={f.images} onChange={addImages} />{reading && <p role="status" className="mt-2 text-sm text-brand">Reading details from photo…</p>}</Section>
        <Section title="Visibility">
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <label className="flex items-center gap-2 text-sm"><Toggle label="Featured" checked={f.featured} onChange={(v) => setF({ ...f, featured: v })} /> Featured product</label>
            <label className="flex items-center gap-2 text-sm"><Toggle label="Published" checked={f.published} onChange={(v) => setF({ ...f, published: v })} /> Published <span className="text-xs text-slate-500">(off = draft, hidden from customers)</span></label>
          </div>
        </Section>
      </form>
      {discard && <ConfirmDialog tone="warn" title="Discard changes?" text="You have unsaved changes. If you close now they will be lost." confirmText="Discard" onClose={() => setDiscard(false)} onConfirm={onClose} />}
    </Modal>
  )
}

const SORTS = { new: 'Newest first', name: 'Name A–Z', 'price-asc': 'Price: low to high', 'price-desc': 'Price: high to low', 'stock-asc': 'Stock: low to high' }
const sorters = { new: null, name: (a, b) => a.name.localeCompare(b.name), 'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price, 'stock-asc': (a, b) => a.stock - b.stock }

export default function Products() {
  const { products, categories, saveProduct, deleteProduct, notify } = useAdmin()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [status, setStatus] = useState(''); const [stock, setStock] = useState(''); const [sort, setSort] = useState('new')
  const [edit, setEdit] = useState(sp.get('new') ? blank : null); const [del, setDel] = useState(null)
  const list = useMemo(() => {
    const out = products.filter((p) => (!cat || p.category === cat)
      && (!status || (status === 'published' ? p.published : status === 'draft' ? !p.published : p.featured))
      && (!stock || (stock === 'out' ? p.stock === 0 : stock === 'low' ? p.stock > 0 && p.stock <= LOW_STOCK : p.stock > LOW_STOCK))
      && `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(q.toLowerCase()))
    return sorters[sort] ? [...out].sort(sorters[sort]) : out
  }, [products, q, cat, status, stock, sort])
  const pg = usePaged(list, 20, `${q}|${cat}|${status}|${stock}|${sort}`)
  const close = () => { setEdit(null); if (sp.get('new')) setSp({}, { replace: true }) }
  const filtered = q || cat || status || stock
  const clear = () => { setQ(''); setCat(''); setStatus(''); setStock('') }
  return (
    <>
      <PageHeader title="Products" subtitle={`${products.length} products`}><PhotoAdd products={products} categories={categories} notify={notify} onReady={setEdit} />
        <button className="btn btn-primary" onClick={() => setEdit(blank)}><Plus size={16} /> Add Product</button></PageHeader>
      <SummaryStrip items={[['All products', products.length], ['Published', products.filter((p) => p.published).length, 'text-green-700'],
        ['Low stock', products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length, 'text-orange-600'], ['Out of stock', products.filter((p) => p.stock === 0).length, 'text-red-600']]} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchInput label="Search products" placeholder="Search name, SKU, brand…" value={q} onChange={setQ} />
        <select aria-label="Filter by category" className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Filter by status" className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option><option value="published">Published</option><option value="draft">Draft (unpublished)</option><option value="featured">Featured</option></select>
        <select aria-label="Filter by stock" className="input !w-auto" value={stock} onChange={(e) => setStock(e.target.value)}><option value="">Any stock</option><option value="in">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select>
        <select aria-label="Sort products" className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>{Object.entries(SORTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      {!list.length ? <Empty icon={PackageSearch} text={products.length ? 'No products match your filters.' : 'No products yet. Click "Add Product" to publish your first one.'}
        action={filtered ? <button className="btn btn-outline" onClick={clear}>Clear filters</button> : !products.length && <button className="btn btn-primary" onClick={() => setEdit(blank)}><Plus size={16} /> Add Product</button>} /> : (
        <TableWrap><thead><tr><Th>Product</Th><Th>Category</Th><Th>Price</Th><Th>Stock</Th><Th>Published</Th><Th>Actions</Th></tr></thead><tbody>
          {pg.rows.map((p) => (
            <tr key={p.id} className="transition hover:bg-slate-50/70">
              <Td><div className="flex items-center gap-3"><ImageBox src={p.images[0]?.url} alt="" icon={p.icon} tone={p.tone} size={20} className="h-12 w-12 shrink-0 rounded-lg ring-1 ring-slate-200" />
                <div className="min-w-0 text-left"><p className="line-clamp-2 font-semibold text-navy">{p.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">{p.sku}{p.brand && <span>· {p.brand}</span>}{p.featured && <span className="inline-flex items-center gap-0.5 font-medium text-amber-700"><Star size={11} className="fill-current" />Featured</span>}</p></div></div></Td>
              <Td>{p.categoryName || categories.find((c) => c.id === p.category)?.name || '—'}</Td>
              <Td><span className="font-semibold">{formatPrice(p.price)}</span> {p.mrp > p.price && <><span className="text-xs text-slate-500 line-through">{formatPrice(p.mrp)}</span> <Pill tone="green">{discountPct(p.price, p.mrp)}% off</Pill></>}</Td>
              <Td><div className="flex flex-col items-end gap-1 md:items-start"><span className={`font-semibold ${p.stock <= LOW_STOCK ? 'text-orange-600' : ''}`}>{p.stock}</span><StockPill stock={p.stock} /></div></Td>
              <Td><div className="flex items-center gap-2"><Toggle label={`Publish ${p.name}`} checked={p.published} onChange={async (v) => { if (await saveProduct({ id: p.id, published: v })) notify(v ? 'Product published' : 'Product unpublished') }} />
                <span className="hidden text-xs font-medium text-slate-500 lg:inline">{p.published ? 'Live' : 'Draft'}</span></div></Td>
              <Td><div className="flex gap-1"><button aria-label={`Edit ${p.name}`} title="Edit" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => setEdit(p)}><Pencil size={16} /></button><button aria-label={`Delete ${p.name}`} title="Delete" className="rounded-lg p-2 text-red-500 hover:bg-red-50" onClick={() => setDel(p)}><Trash2 size={16} /></button></div></Td>
            </tr>))}
        </tbody></TableWrap>)}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
      {edit && <ProductForm initial={{ ...blank, ...edit, specList: edit.specList?.length ? edit.specList : blank.specList, images: edit.images || [] }} onClose={close} />}
      {del && <ConfirmDialog title="Delete product?" text={`"${del.name}" will be removed from the shop. This cannot be undone.`} confirmText="Delete product" onClose={() => setDel(null)} onConfirm={async () => { if (await deleteProduct(del)) notify('Product deleted') }}
        details={<div className="mt-3 flex items-center gap-3 rounded-lg bg-slate-50 p-2.5"><ImageBox src={del.images[0]?.url} alt="" icon={del.icon} tone={del.tone} size={16} className="h-10 w-10 shrink-0 rounded-md" /><div className="min-w-0"><p className="truncate font-semibold text-navy">{del.name}</p><p className="text-xs">{del.sku} · {formatPrice(del.price)} · {del.stock} in stock</p></div></div>} />}
    </>
  )
}

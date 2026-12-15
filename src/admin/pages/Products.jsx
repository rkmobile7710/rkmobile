import { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react'
import { usePaged } from '../../hooks/usePaged.js'
import Pagination from '../../components/Pagination.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, ConfirmDialog, Field, Toggle, TableWrap, Th, Td, Empty, ImageUploader } from '../components/ui.jsx'
import ImageBox from '../../components/ImageBox.jsx'
import { formatPrice, discountPct } from '../../lib/utils.js'

const blank = { name: '', category: '', description: '', price: '', mrp: '', stock: '', brand: '', sku: '', specList: [{ k: '', v: '' }], images: [], featured: false, published: true }

function ProductForm({ initial, onClose }) {
  const { categories, products, saveProduct, notify } = useAdmin()
  const [f, setF] = useState(initial); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const setSpec = (i, k, v) => setF({ ...f, specList: f.specList.map((s, n) => (n === i ? { ...s, [k]: v } : s)) })
  const submit = async (e) => {
    e.preventDefault(); const er = {}; const price = Number(f.price), mrp = Number(f.mrp), stock = Number(f.stock)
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
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Product name *" error={err.name}><input className="input" value={f.name} onChange={set('name')} /></Field></div>
        <Field label="Category *" error={err.category}><select className="input" value={f.category} onChange={set('category')}><option value="">Select…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Brand"><input className="input" value={f.brand} onChange={set('brand')} /></Field>
        <Field label="Selling price (₹) *" error={err.price}><input type="number" min="0" step="0.01" className="input" value={f.price} onChange={set('price')} /></Field>
        <Field label="MRP (₹) *" error={err.mrp} hint={Number(f.mrp) > Number(f.price) && Number(f.price) > 0 ? `Discount shown to customers: ${discountPct(Number(f.price), Number(f.mrp))}% off` : undefined}><input type="number" min="0" step="0.01" className="input" value={f.mrp} onChange={set('mrp')} /></Field>
        <Field label="Stock quantity *" error={err.stock}><input type="number" min="0" step="1" className="input" value={f.stock} onChange={set('stock')} /></Field>
        <Field label="SKU *" error={err.sku}><input className="input" value={f.sku} onChange={set('sku')} /></Field>
        <div className="sm:col-span-2"><Field label="Description" error={err.description}><textarea rows={3} className="input" value={f.description} onChange={set('description')} /></Field></div>
      </div>
      <div>
        <p className="mb-1 text-sm font-medium">Specifications</p>
        {f.specList.map((s, i) => (
          <div key={i} className="mb-2 flex gap-2">
            <input aria-label="Spec name" placeholder="e.g. Battery" className="input" value={s.k} onChange={(e) => setSpec(i, 'k', e.target.value)} />
            <input aria-label="Spec value" placeholder="e.g. 5000 mAh" className="input" value={s.v} onChange={(e) => setSpec(i, 'v', e.target.value)} />
            <button type="button" aria-label="Remove spec" className="px-2 text-slate-400 hover:text-red-500" onClick={() => setF({ ...f, specList: f.specList.filter((_, n) => n !== i) })}><X size={16} /></button>
          </div>))}
        <button type="button" className="text-sm font-semibold text-brand" onClick={() => setF({ ...f, specList: [...f.specList, { k: '', v: '' }] })}>+ Add specification</button>
      </div>
      <div><p className="mb-1 text-sm font-medium">Product images</p><ImageUploader images={f.images} onChange={(images) => setF({ ...f, images })} /></div>
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 text-sm"><Toggle label="Featured" checked={f.featured} onChange={(v) => setF({ ...f, featured: v })} /> Featured product</label>
        <label className="flex items-center gap-2 text-sm"><Toggle label="Published" checked={f.published} onChange={(v) => setF({ ...f, published: v })} /> Published</label>
      </div>
      <div className="flex justify-end gap-2 border-t pt-4"><button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : f.id ? 'Save changes' : 'Add product'}</button></div>
    </form>
  )
}

export default function Products() {
  const { products, categories, saveProduct, deleteProduct, notify } = useAdmin()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(''); const [cat, setCat] = useState('')
  const [edit, setEdit] = useState(sp.get('new') ? blank : null); const [del, setDel] = useState(null)
  const list = useMemo(() => products.filter((p) => (!cat || p.category === cat) && `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(q.toLowerCase())), [products, q, cat])
  const pg = usePaged(list, 20, `${q}|${cat}`)
  const close = () => { setEdit(null); if (sp.get('new')) setSp({}, { replace: true }) }
  return (
    <>
      <PageHeader title="Products" subtitle={`${products.length} products`}><button className="btn btn-primary" onClick={() => setEdit(blank)}><Plus size={16} /> Add Product</button></PageHeader>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input aria-label="Search products" placeholder="Search name, SKU, brand…" className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select aria-label="Filter by category" className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      {!list.length ? <Empty text={products.length ? 'No products match your search.' : 'No products yet. Click "Add Product" to publish your first one.'} /> : (
        <TableWrap><thead><tr><Th>Product</Th><Th>Category</Th><Th>Price</Th><Th>Stock</Th><Th>Published</Th><Th>Actions</Th></tr></thead><tbody>
          {pg.rows.map((p) => (
            <tr key={p.id}>
              <Td><div className="flex items-center gap-3"><ImageBox src={p.images[0]?.url} alt="" icon={p.icon} tone={p.tone} size={18} className="h-10 w-10 shrink-0 rounded-md" />
                <div><p className="font-medium text-navy">{p.name}</p><p className="text-xs text-slate-500">{p.sku}{p.featured && ' · Featured'}</p></div></div></Td>
              <Td>{p.categoryName || categories.find((c) => c.id === p.category)?.name || '—'}</Td>
              <Td>{formatPrice(p.price)} <span className="text-xs text-slate-400 line-through">{formatPrice(p.mrp)}</span></Td>
              <Td className={p.stock <= 5 ? 'font-semibold text-orange-600' : ''}>{p.stock}</Td>
              <Td><Toggle label={`Publish ${p.name}`} checked={p.published} onChange={async (v) => { if (await saveProduct({ id: p.id, published: v })) notify(v ? 'Product published' : 'Product unpublished') }} /></Td>
              <Td><div className="flex gap-1"><button aria-label={`Edit ${p.name}`} className="rounded p-2 hover:bg-slate-100" onClick={() => setEdit(p)}><Pencil size={16} /></button><button aria-label={`Delete ${p.name}`} className="rounded p-2 text-red-500 hover:bg-red-50" onClick={() => setDel(p)}><Trash2 size={16} /></button></div></Td>
            </tr>))}
        </tbody></TableWrap>)}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
      {edit && <Modal wide title={edit.id ? 'Edit Product' : 'Add Product'} onClose={close}><ProductForm initial={{ ...blank, ...edit, specList: edit.specList?.length ? edit.specList : blank.specList, images: edit.images || [] }} onClose={close} /></Modal>}
      {del && <ConfirmDialog title="Delete product?" text={`"${del.name}" will be removed. This cannot be undone.`} onClose={() => setDel(null)} onConfirm={async () => { if (await deleteProduct(del)) notify('Product deleted') }} />}
    </>
  )
}

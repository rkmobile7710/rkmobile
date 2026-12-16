import { useState } from 'react'
import { Plus, Pencil, Trash2, Tags, Eye, EyeOff } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, ConfirmDialog, Field, Toggle, Empty, ImageUploader, Pill, Busy, SummaryStrip } from '../components/ui.jsx'
import ImageBox from '../../components/ImageBox.jsx'
import { iconMap } from '../../lib/icons.js'
import { toneFor } from '../../lib/constants.js'

const FORM_ID = 'category-form'

export default function Categories() {
  const { categories, products, saveCategory, setCategoryVisible, deleteCategory, notify } = useAdmin()
  const [edit, setEdit] = useState(null); const [del, setDel] = useState(null)
  const [name, setName] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const open = (c) => { setEdit(c); setName(c.name || ''); setErr('') }
  const count = (c) => products.filter((p) => p.category === c.id).length
  const submit = async (e) => {
    e.preventDefault(); const n = name.trim()
    if (n.length < 2) return setErr('Name must be at least 2 characters')
    if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.id !== edit.id)) return setErr('This category already exists')
    setErr(''); setBusy(true)
    const done = await saveCategory({ ...edit, name: n, order: edit.id ? edit.order : (Math.max(0, ...categories.map((c) => c.order)) + 1) })
    setBusy(false)
    if (done) { notify(edit.id ? 'Category updated' : 'Category added'); setEdit(null) }
  }
  return (
    <>
      <PageHeader title="Categories" subtitle={`${categories.length} categories`}><button className="btn btn-primary" onClick={() => open({ visible: true, image: null, icon: 'Package' })}><Plus size={16} /> Add Category</button></PageHeader>
      {categories.length > 0 && <SummaryStrip items={[['Categories', categories.length], ['Visible on website', categories.filter((c) => c.visible).length, 'text-green-700'], ['Hidden', categories.filter((c) => !c.visible).length], ['Empty (no products)', categories.filter((c) => !count(c)).length, 'text-orange-600']]} />}
      {!categories.length ? <Empty icon={Tags} text="No categories yet. Add your first category." action={<button className="btn btn-primary" onClick={() => open({ visible: true, image: null, icon: 'Package' })}><Plus size={16} /> Add Category</button>} /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {categories.map((c) => (
            <article key={c.id} data-testid="category-card" className={`overflow-hidden rounded-xl bg-white shadow-card transition hover:shadow-lift ${c.visible ? '' : 'opacity-80'}`}>
              <div className="relative">
                <ImageBox src={c.image?.url} alt="" icon={c.icon} tone={c.tone} size={44} className="aspect-[2/1] w-full" />
                <span className="absolute left-3 top-3">{c.visible ? <Pill tone="green" dot>Visible</Pill> : <Pill tone="slate" dot>Hidden</Pill>}</span>
              </div>
              <div className="p-4">
                <h2 className="truncate text-base font-bold text-navy">{c.name}</h2>
                <p className="mt-0.5 text-sm text-slate-500">{count(c)} {count(c) === 1 ? 'product' : 'products'}</p>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600"><Toggle label={`Show ${c.name} on website`} checked={c.visible} onChange={async (v) => { if (await setCategoryVisible(c.id, v)) notify(v ? 'Category visible' : 'Category hidden') }} />{c.visible ? <Eye size={14} /> : <EyeOff size={14} />}</label>
                  <div className="flex gap-1"><button aria-label={`Edit ${c.name}`} title="Edit" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => open(c)}><Pencil size={16} /></button><button aria-label={`Delete ${c.name}`} title="Delete" className="rounded-lg p-2 text-red-500 hover:bg-red-50" onClick={() => setDel(c)}><Trash2 size={16} /></button></div>
                </div>
              </div>
            </article>))}
        </div>)}
      {edit && (
        <Modal title={edit.id ? 'Edit Category' : 'Add Category'} onClose={() => setEdit(null)}
          footer={<><button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Cancel</button><button type="submit" form={FORM_ID} className="btn btn-primary" disabled={busy}><Busy on={busy}>Save</Busy></button></>}>
          <form id={FORM_ID} onSubmit={submit} noValidate className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <ImageBox src={edit.image?.url} alt="" icon={edit.icon} tone={edit.tone || toneFor(name || 'new')} size={26} className="h-16 w-16 shrink-0 rounded-lg" />
              <div className="min-w-0"><p className="truncate font-bold text-navy">{name.trim() || 'Category name'}</p><p className="text-xs text-slate-500">Preview of how it looks on the website</p></div>
            </div>
            <Field label="Category name *" error={err}><input className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Icon (shown when there is no image)"><select className="input" value={edit.icon} onChange={(e) => setEdit({ ...edit, icon: e.target.value })}>{Object.keys(iconMap).map((k) => <option key={k}>{k}</option>)}</select></Field>
            <div><p className="mb-1 text-sm font-medium">Category image</p><ImageUploader multiple={false} images={edit.image ? [edit.image] : []} onChange={(im) => setEdit({ ...edit, image: im[0] || null })} /></div>
            <label className="flex items-center gap-2 text-sm"><Toggle label="Visible" checked={edit.visible} onChange={(v) => setEdit({ ...edit, visible: v })} /> Visible on website</label>
          </form>
        </Modal>)}
      {del && <ConfirmDialog title="Delete category?" confirmText="Delete category" text={`Delete "${del.name}"? Categories that still have products cannot be deleted.`} onClose={() => setDel(null)} onConfirm={async () => { if (await deleteCategory(del)) notify('Category deleted') }}
        details={count(del) > 0 && <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-xs font-medium text-amber-800">{count(del)} {count(del) === 1 ? 'product still uses' : 'products still use'} this category. Move or delete {count(del) === 1 ? 'it' : 'them'} first, otherwise this will be refused.</p>} />}
    </>
  )
}

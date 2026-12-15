import { useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, ConfirmDialog, Field, Toggle, TableWrap, Th, Td, Empty, ImageUploader } from '../components/ui.jsx'
import ImageBox from '../../components/ImageBox.jsx'
import { iconMap } from '../../lib/icons.js'

export default function Categories() {
  const { categories, products, saveCategory, setCategoryVisible, deleteCategory, notify } = useAdmin()
  const [edit, setEdit] = useState(null); const [del, setDel] = useState(null)
  const [name, setName] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const open = (c) => { setEdit(c); setName(c.name || ''); setErr('') }
  const submit = async (e) => {
    e.preventDefault(); const n = name.trim()
    if (n.length < 2) return setErr('Name must be at least 2 characters')
    if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.id !== edit.id)) return setErr('This category already exists')
    setBusy(true)
    const done = await saveCategory({ ...edit, name: n, order: edit.id ? edit.order : (Math.max(0, ...categories.map((c) => c.order)) + 1) })
    setBusy(false)
    if (done) { notify(edit.id ? 'Category updated' : 'Category added'); setEdit(null) }
  }
  return (
    <>
      <PageHeader title="Categories" subtitle={`${categories.length} categories`}><button className="btn btn-primary" onClick={() => open({ visible: true, image: null, icon: 'Package' })}><Plus size={16} /> Add Category</button></PageHeader>
      {!categories.length ? <Empty text="No categories yet. Add your first category." /> : (
        <TableWrap><thead><tr><Th>Category</Th><Th>Products</Th><Th>Visible</Th><Th>Actions</Th></tr></thead><tbody>
          {categories.map((c) => (
            <tr key={c.id}>
              <Td><div className="flex items-center gap-3"><ImageBox src={c.image?.url} alt="" icon={c.icon} tone={c.tone} size={18} className="h-10 w-10 rounded-md" /><span className="font-medium text-navy">{c.name}</span></div></Td>
              <Td>{products.filter((p) => p.category === c.id).length}</Td>
              <Td><Toggle label={`Show ${c.name} on website`} checked={c.visible} onChange={async (v) => { if (await setCategoryVisible(c.id, v)) notify(v ? 'Category visible' : 'Category hidden') }} /></Td>
              <Td><div className="flex gap-1"><button aria-label={`Edit ${c.name}`} className="rounded p-2 hover:bg-slate-100" onClick={() => open(c)}><Pencil size={16} /></button><button aria-label={`Delete ${c.name}`} className="rounded p-2 text-red-500 hover:bg-red-50" onClick={() => setDel(c)}><Trash2 size={16} /></button></div></Td>
            </tr>))}
        </tbody></TableWrap>)}
      {edit && (
        <Modal title={edit.id ? 'Edit Category' : 'Add Category'} onClose={() => setEdit(null)}>
          <form onSubmit={submit} noValidate className="space-y-4">
            <Field label="Category name *" error={err}><input className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Icon (shown when there is no image)"><select className="input" value={edit.icon} onChange={(e) => setEdit({ ...edit, icon: e.target.value })}>{Object.keys(iconMap).map((k) => <option key={k}>{k}</option>)}</select></Field>
            <div><p className="mb-1 text-sm font-medium">Category image</p><ImageUploader multiple={false} images={edit.image ? [edit.image] : []} onChange={(im) => setEdit({ ...edit, image: im[0] || null })} /></div>
            <label className="flex items-center gap-2 text-sm"><Toggle label="Visible" checked={edit.visible} onChange={(v) => setEdit({ ...edit, visible: v })} /> Visible on website</label>
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
          </form>
        </Modal>)}
      {del && <ConfirmDialog title="Delete category?" text={`Delete "${del.name}"? Categories that still have products cannot be deleted.`} onClose={() => setDel(null)} onConfirm={async () => { if (await deleteCategory(del)) notify('Category deleted') }} />}
    </>
  )
}

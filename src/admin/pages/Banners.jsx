import { useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, ConfirmDialog, Field, Toggle, Card, Empty, ImageUploader } from '../components/ui.jsx'

const blank = { title: '', text: '', cta: 'Shop Now', link: '/products', image: null, visible: true }

export default function Banners() {
  const { banners, saveBanner, setBannerVisible, deleteBanner, notify } = useAdmin()
  const [edit, setEdit] = useState(null); const [del, setDel] = useState(null); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); const er = {}
    if (edit.title.trim().length < 3) er.title = 'Title must be at least 3 characters'
    if (!edit.cta.trim()) er.cta = 'Button text is required'
    if (!/^(\/|https:\/\/)/.test(edit.link.trim())) er.link = 'Use a path like /products or a full https:// URL'
    setErr(er); if (Object.keys(er).length) return
    setBusy(true)
    const done = await saveBanner({ ...edit, order: edit.id ? edit.order : Math.max(0, ...banners.map((b) => b.order)) + 1 })
    setBusy(false)
    if (done) { notify(edit.id ? 'Banner updated' : 'Banner added'); setEdit(null) }
  }
  return (
    <>
      <PageHeader title="Banners" subtitle="Homepage promotional banners"><button className="btn btn-primary" onClick={() => { setErr({}); setEdit(blank) }}><Plus size={16} /> Add Banner</button></PageHeader>
      {!banners.length ? <Empty text="No banners yet. The homepage shows a plain welcome banner until you add one." /> : <div className="grid gap-4 md:grid-cols-2">{banners.map((b) => (
        <Card key={b.id} className="!p-0 overflow-hidden">
          <div className={`relative flex h-36 items-end bg-gradient-to-r p-4 text-white ${b.tone}`}>
            {b.image && <><img src={b.image.url} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-black/45" /></>}
            <div className="relative"><p className="font-bold">{b.title}</p><p className="text-sm text-white/80">{b.text}</p></div></div>
          <div className="flex items-center justify-between gap-2 p-3">
            <label className="flex items-center gap-2 text-sm"><Toggle label="Visible" checked={b.visible} onChange={async (v) => { if (await setBannerVisible(b.id, v)) notify(v ? 'Banner visible' : 'Banner hidden') }} />{b.visible ? 'Visible' : 'Hidden'}</label>
            <div className="flex gap-1"><button aria-label={`Edit ${b.title}`} className="rounded p-2 hover:bg-slate-100" onClick={() => { setErr({}); setEdit(b) }}><Pencil size={16} /></button><button aria-label={`Delete ${b.title}`} className="rounded p-2 text-red-500 hover:bg-red-50" onClick={() => setDel(b)}><Trash2 size={16} /></button></div>
          </div>
        </Card>))}</div>}
      {edit && (
        <Modal title={edit.id ? 'Edit Banner' : 'Add Banner'} onClose={() => setEdit(null)}>
          <form onSubmit={submit} noValidate className="space-y-4">
            <Field label="Title *" error={err.title}><input className="input" maxLength={120} value={edit.title} onChange={set('title')} /></Field>
            <Field label="Promotional text"><input className="input" maxLength={250} value={edit.text} onChange={set('text')} /></Field>
            <div className="grid grid-cols-2 gap-3"><Field label="Button text *" error={err.cta}><input className="input" maxLength={40} value={edit.cta} onChange={set('cta')} /></Field><Field label="Button link *" error={err.link}><input className="input" value={edit.link} onChange={set('link')} /></Field></div>
            <div><p className="mb-1 text-sm font-medium">Banner image</p><ImageUploader multiple={false} images={edit.image ? [edit.image] : []} onChange={(im) => setEdit({ ...edit, image: im[0] || null })} /></div>
            <label className="flex items-center gap-2 text-sm"><Toggle label="Visible" checked={edit.visible} onChange={(v) => setEdit({ ...edit, visible: v })} /> Visible on website</label>
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
          </form>
        </Modal>)}
      {del && <ConfirmDialog title="Delete banner?" text={`"${del.title}" will be removed.`} onClose={() => setDel(null)} onConfirm={async () => { if (await deleteBanner(del)) notify('Banner deleted') }} />}
    </>
  )
}

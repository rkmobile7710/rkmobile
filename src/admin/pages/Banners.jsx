import { useState } from 'react'
import { Plus, Pencil, Trash2, Image as ImageIcon } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, ConfirmDialog, Field, Toggle, Card, Empty, ImageUploader, Pill, Busy } from '../components/ui.jsx'
import { BANNER_TONES } from '../../lib/constants.js'

const blank = { title: '', text: '', cta: 'Shop Now', link: '/products', image: null, visible: true }
const FORM_ID = 'banner-form'

// How a banner looks: photo (if any) over a dark overlay, or the colour gradient.
const Preview = ({ b, tall }) => (
  <div className={`relative flex items-end overflow-hidden bg-gradient-to-r p-4 text-white ${tall ? 'h-40 rounded-xl' : 'h-36'} ${b.tone || BANNER_TONES[0]}`}>
    {b.image && <><img src={b.image.url} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-black/45" /></>}
    <div className="relative min-w-0"><p className="truncate font-bold">{b.title || 'Banner title'}</p><p className="line-clamp-2 text-sm text-white/80">{b.text}</p>
      {b.cta && <span className="mt-2 inline-block rounded-md bg-accent px-3 py-1 text-xs font-bold text-navy">{b.cta}</span>}</div></div>
)

export default function Banners() {
  const { banners, saveBanner, setBannerVisible, deleteBanner, notify } = useAdmin()
  const [edit, setEdit] = useState(null); const [del, setDel] = useState(null); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); const er = {}
    if (edit.title.trim().length < 3) er.title = 'Title must be at least 3 characters'
    if (!edit.cta.trim()) er.cta = 'Button text is required'
    if (!/^(\/|https:\/\/)/.test(edit.link.trim())) er.link = 'Use a path like /products or a full https:// URL'
    setErr(er); if (Object.keys(er).length) return notify('Please fix the highlighted fields', 'err')
    setBusy(true)
    const done = await saveBanner({ ...edit, order: edit.id ? edit.order : Math.max(0, ...banners.map((b) => b.order)) + 1 })
    setBusy(false)
    if (done) { notify(edit.id ? 'Banner updated' : 'Banner added'); setEdit(null) }
  }
  return (
    <>
      <PageHeader title="Banners" subtitle={`Homepage promotional banners · ${banners.filter((b) => b.visible).length} of ${banners.length} visible`}><button className="btn btn-primary" onClick={() => { setErr({}); setEdit(blank) }}><Plus size={16} /> Add Banner</button></PageHeader>
      {!banners.length ? <Empty icon={ImageIcon} text="No banners yet. The homepage shows a plain welcome banner until you add one." action={<button className="btn btn-primary" onClick={() => { setErr({}); setEdit(blank) }}><Plus size={16} /> Add Banner</button>} /> : <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{banners.map((b) => (
        <Card key={b.id} className="!p-0 overflow-hidden transition hover:shadow-lift">
          <div className="relative"><Preview b={b} /><span className="absolute right-3 top-3">{b.visible ? <Pill tone="green" dot>Visible</Pill> : <Pill tone="slate" dot>Hidden</Pill>}</span></div>
          <div className="flex items-center justify-between gap-2 p-3">
            <label className="flex items-center gap-2 text-sm"><Toggle label="Visible" checked={b.visible} onChange={async (v) => { if (await setBannerVisible(b.id, v)) notify(v ? 'Banner visible' : 'Banner hidden') }} />{b.visible ? 'Visible' : 'Hidden'}</label>
            <div className="flex gap-1"><button aria-label={`Edit ${b.title}`} title="Edit" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => { setErr({}); setEdit(b) }}><Pencil size={16} /></button><button aria-label={`Delete ${b.title}`} title="Delete" className="rounded-lg p-2 text-red-500 hover:bg-red-50" onClick={() => setDel(b)}><Trash2 size={16} /></button></div>
          </div>
        </Card>))}</div>}
      {edit && (
        <Modal wide title={edit.id ? 'Edit Banner' : 'Add Banner'} subtitle="The preview updates as you type." onClose={() => setEdit(null)}
          footer={<><button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Cancel</button><button type="submit" form={FORM_ID} className="btn btn-primary" disabled={busy}><Busy on={busy}>Save</Busy></button></>}>
          <form id={FORM_ID} onSubmit={submit} noValidate className="space-y-4">
            <Preview b={edit} tall />
            <Field label="Title *" error={err.title}><input className="input" maxLength={120} value={edit.title} onChange={set('title')} /></Field>
            <Field label="Promotional text"><input className="input" maxLength={250} value={edit.text} onChange={set('text')} /></Field>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Button text *" error={err.cta}><input className="input" maxLength={40} value={edit.cta} onChange={set('cta')} /></Field><Field label="Button link *" error={err.link} hint="e.g. /products or https://…"><input className="input" value={edit.link} onChange={set('link')} /></Field></div>
            <div><p className="mb-1 text-sm font-medium">Banner image</p><ImageUploader multiple={false} size="h-28 w-44" images={edit.image ? [edit.image] : []} onChange={(im) => setEdit({ ...edit, image: im[0] || null })} /></div>
            <label className="flex items-center gap-2 text-sm"><Toggle label="Visible" checked={edit.visible} onChange={(v) => setEdit({ ...edit, visible: v })} /> Visible on website</label>
          </form>
        </Modal>)}
      {del && <ConfirmDialog title="Delete banner?" confirmText="Delete banner" text={`"${del.title}" will be removed from the homepage.`} onClose={() => setDel(null)} onConfirm={async () => { if (await deleteBanner(del)) notify('Banner deleted') }} />}
    </>
  )
}

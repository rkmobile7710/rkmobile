import { useEffect, useState } from 'react'
import { Plus, Trash2, Image as ImageIcon } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, ConfirmDialog, Toggle, Card, Empty } from '../components/ui.jsx'
import CardPreview from '../../components/CardPreview.jsx'
import { loadCards, addCard, setCardVisible, deleteCard, cardLabel } from '../../services/cards.js'

export default function Cards() {
  const { notify } = useAdmin()
  const [cards, setCards] = useState([]); const [busy, setBusy] = useState(false); const [del, setDel] = useState(null)
  const fail = (e) => notify(e.message || 'Something went wrong', 'err')
  const reload = () => loadCards().then(setCards).catch(fail)
  useEffect(() => { reload() }, [])

  // One by one, so numbers follow the order of the selected files.
  const upload = async (e) => {
    const files = Array.from(e.target.files); e.target.value = ''
    setBusy(true); let added = 0
    for (const f of files) { try { await addCard(f); added++ } catch (err) { fail(err) } }
    await reload(); setBusy(false)
    if (added) notify(`${added} card sample(s) added`)
  }
  const picker = (
    <label className="btn btn-primary cursor-pointer focus-within:ring-2"><Plus size={16} /> {busy ? 'Uploading…' : 'Add card samples'}
      <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={busy} onChange={upload} /></label>
  )
  return (
    <>
      <PageHeader title="Card Samples" subtitle={`${cards.length} samples`}>{picker}</PageHeader>
      {!cards.length ? <Empty icon={ImageIcon} text="No card samples yet. Add photos or PDFs and each one gets a number." /> : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{cards.map((c) => (
          <Card key={c.id} className="!p-0 overflow-hidden">
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="block"><CardPreview card={c} label={cardLabel(c.card_no)} /></a>
            <div className="p-3">
              <p className="font-bold text-navy">{cardLabel(c.card_no)}</p>
              <div className="mt-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm"><Toggle label="Visible" checked={c.is_visible} onChange={(v) => setCardVisible(c.id, v).then(reload).catch(fail)} />{c.is_visible ? 'Visible' : 'Hidden'}</label>
                <button aria-label={`Delete ${cardLabel(c.card_no)}`} className="rounded-lg p-2 text-red-500 hover:bg-red-50" onClick={() => setDel(c)}><Trash2 size={16} /></button>
              </div>
            </div>
          </Card>))}</div>)}
      {del && <ConfirmDialog title={`Delete ${cardLabel(del.card_no)}?`} confirmText="Delete card" text="The photo will be removed. This number will not be used again." onClose={() => setDel(null)}
        onConfirm={() => deleteCard(del).then(() => { notify('Card deleted'); reload() }).catch(fail)} />}
    </>
  )
}

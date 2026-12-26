import { ShieldCheck, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { hashOwnerPin, isPinAlreadyUsed } from '../lib/ownerAuth'
import type { OwnerAccount } from '../types'

interface OwnersSetupCardProps {
  owners: OwnerAccount[]
  ownerWhatsApp?: string
  onSaveOwners: (next: OwnerAccount[]) => void
  onUpdateWhatsApp: (num: string) => void
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

export function OwnersSetupCard({
  owners,
  ownerWhatsApp = '',
  onSaveOwners,
  onUpdateWhatsApp,
  onToast,
}: OwnersSetupCardProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pin, setPin] = useState('')

  const handleAddOwner = async (e: React.FormEvent) => {
    e.preventDefault()
    if (owners.length >= 3) {
      onToast('Maximum 3 equal Main Owners supported.', 'info')
      return
    }
    const cleanEmail = email.trim().toLowerCase()
    const cleanName = name.trim()
    const cleanPin = pin.trim()
    if (!cleanName || !cleanEmail.includes('@')) {
      onToast('Enter valid Name and Firebase email.', 'error')
      return
    }
    if (!/^\d{4}$/.test(cleanPin)) {
      onToast('Owner PIN must be exactly 4 digits.', 'error')
      return
    }
    if (owners.some((o) => o.email.toLowerCase() === cleanEmail)) {
      onToast('This email is already added.', 'error')
      return
    }
    const duplicatePin = await isPinAlreadyUsed(cleanPin, owners)
    if (duplicatePin) {
      onToast('This 4-digit PIN is already used by another Owner! Choose a unique PIN.', 'error')
      return
    }
    const { pinSalt, pinHash } = await hashOwnerPin(cleanPin)
    onSaveOwners([
      ...owners,
      {
        id: `own_${Date.now()}`,
        displayName: cleanName,
        email: cleanEmail,
        pinSalt,
        pinHash,
        updatedAt: Date.now(),
      },
    ])
    setName('')
    setEmail('')
    setPin('')
    onToast(`Added Main Owner: ${cleanName} (unique PIN hashed & saved)`, 'success')
  }

  return (
    <section className="space-y-4 rounded-3xl border border-[#146356]/30 bg-white p-5 shadow-2xs">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E2EFEA] text-[#146356]">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            3 Equal Main Owners &amp; Counter PIN Switch
          </h3>
          <p className="text-[11px] text-slate-500">
            Separate emails + unique secret 4-digit PINs (stored salted SHA-256 hash, Owner-only)
          </p>
        </div>
      </div>

      <ul className="space-y-2">
        {owners.length === 0 ? (
          <li className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            Default Main Owner (`hanan4611100@gmail.com`) active using legacy PIN until you add 1–3 Owners below.
          </li>
        ) : (
          owners.map((o) => (
            <li
              key={o.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-extrabold text-slate-900">{o.displayName}</div>
                <div className="truncate text-[10.5px] text-slate-500">
                  {o.email} • PIN: {o.pinHash ? '•••• (hashed)' : 'not set'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSaveOwners(owners.filter((x) => x.id !== o.id))}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))
        )}
      </ul>

      {owners.length < 3 && (
        <form onSubmit={(e) => void handleAddOwner(e)} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <input
            required
            placeholder="Owner Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-bold"
          />
          <input
            required
            type="email"
            placeholder="Gmail / Firebase Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs"
          />
          <input
            required
            type="password"
            inputMode="numeric"
            maxLength={4}
            placeholder="Unique 4-digit PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="h-10 rounded-xl border border-slate-200 px-3 text-center font-mono text-xs font-bold tracking-widest"
          />
          <button
            type="submit"
            className="flex h-10 items-center justify-center gap-1 rounded-xl bg-[#146356] px-3 text-xs font-extrabold text-white"
          >
            <UserPlus className="h-3.5 w-3.5" /> Add Owner
          </button>
        </form>
      )}

      <div className="border-t border-slate-100 pt-3">
        <label className="mb-1 block text-xs font-bold text-slate-600">
          Owner WhatsApp Number (for Nightly Close Day Summary)
        </label>
        <input
          value={ownerWhatsApp}
          onChange={(e) => onUpdateWhatsApp(e.target.value)}
          placeholder="03xx-xxxxxxx"
          className="h-10 w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
        />
      </div>
    </section>
  )
}

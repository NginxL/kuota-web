import { useState, type FormEvent } from 'react';
import { LogOut, Plus, UserPlus, Users, X } from 'lucide-react';
import { es } from '../i18n/es';
import type { CardRecord, HouseholdMemberRecord, PaymentSpaceRecord } from '../lib/kuotaStore';
import type { AccentTheme } from '../lib/theme';

interface FamilySpacesViewProps {
  isDemo: boolean;
  accent: AccentTheme;
  spaces: PaymentSpaceRecord[];
  cards: CardRecord[];
  members: HouseholdMemberRecord[];
  onCreateSpace: (name: string, spaceType: 'personal' | 'family' | 'custom') => void;
  onAssignCardSpace: (cardId: string, spaceId: string | null) => void;
  onInviteMember: (email: string) => void;
  onRemoveMember: (memberId: string) => void;
}

export function FamilySpacesView({
  isDemo,
  accent,
  spaces,
  cards,
  members,
  onCreateSpace,
  onAssignCardSpace,
  onInviteMember,
  onRemoveMember,
}: FamilySpacesViewProps) {
  const [spaceName, setSpaceName] = useState('');
  const [spaceType, setSpaceType] = useState<'personal' | 'family' | 'custom'>('family');
  const [inviteEmail, setInviteEmail] = useState('');

  const handleCreateSpace = (e: FormEvent) => {
    e.preventDefault();
    if (!spaceName.trim()) return;
    onCreateSpace(spaceName.trim(), spaceType);
    setSpaceName('');
  };

  const handleInvite = (e: FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    onInviteMember(inviteEmail.trim());
    setInviteEmail('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">{es.family.title}</h1>
        <p className="text-sm text-[#94A3B8]">{es.family.subtitle}</p>
      </div>

      {/* Crear espacio */}
      <section className="rounded-xl border border-white/10 bg-[#171B24] p-5 space-y-4">
        <h2 className="text-base font-medium text-white">{es.family.createSpaceTitle}</h2>
        <form onSubmit={handleCreateSpace} className="flex flex-wrap gap-2">
          <input
            value={spaceName}
            onChange={(e) => setSpaceName(e.target.value)}
            placeholder={es.family.spaceNamePlaceholder}
            className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
          />
          <select
            value={spaceType}
            onChange={(e) => setSpaceType(e.target.value as 'personal' | 'family' | 'custom')}
            className="rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
          >
            <option value="personal">{es.family.spaceTypes.personal}</option>
            <option value="family">{es.family.spaceTypes.family}</option>
            <option value="custom">{es.family.spaceTypes.custom}</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white"
            style={{ backgroundColor: accent.hex }}
          >
            <Plus className="h-4 w-4" />
            {es.app.add}
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {spaces.map((sp) => {
            const spCards = cards.filter((c) => c.spaceId === sp.id);
            return (
              <div key={sp.id} className="rounded-lg border border-white/10 bg-[#0F1218] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{sp.name}</span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-[#CBD5E1]">
                    {es.family.spaceTypes[sp.spaceType]}
                  </span>
                </div>
                <p className="text-xs text-[#64748B]">{spCards.length} tarjeta(s)</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Asignación de tarjetas + Miembros */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#171B24] p-5 space-y-3">
          <h2 className="text-base font-medium text-white">{es.family.assignCardsTitle}</h2>
          <div className="space-y-2">
            {cards.map((card) => (
              <div
                key={card.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2"
              >
                <span className="text-sm text-white">{card.name}</span>
                <select
                  value={card.spaceId ?? ''}
                  onChange={(e) => onAssignCardSpace(card.id, e.target.value || null)}
                  className="rounded border border-white/10 bg-[#171B24] px-2.5 py-1 text-xs text-white"
                >
                  <option value="">{es.family.unassignedSpace}</option>
                  {spaces.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-white/10 bg-[#171B24] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#94A3B8]" />
            <h2 className="text-base font-medium text-white">{es.family.membersTitle}</h2>
          </div>

          {isDemo && <p className="text-xs text-[#94A3B8]">{es.family.demoMemberNote}</p>}

          <form onSubmit={handleInvite} className="flex gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder={es.family.inviteEmailPlaceholder}
              className="flex-1 rounded-lg border border-white/10 bg-[#0F1218] px-3 py-1.5 text-sm text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-white"
              style={{ backgroundColor: accent.hex }}
            >
              <UserPlus className="h-4 w-4" />
              {es.family.inviteBtn}
            </button>
          </form>

          <div className="space-y-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-xs"
              >
                <div>
                  <span className="text-white">{m.email}</span>
                  <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#CBD5E1]">
                    {m.role === 'owner'
                      ? es.family.ownerRole
                      : m.role === 'editor'
                        ? es.family.editorRole
                        : es.family.viewerRole}
                  </span>
                </div>
                {m.role !== 'owner' ? (
                  <button
                    type="button"
                    onClick={() => onRemoveMember(m.id)}
                    className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    {es.family.removeMember}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#64748B]">
                    <LogOut className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

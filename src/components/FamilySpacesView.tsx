import { useState, type DragEvent, type FormEvent } from 'react';
import { GripVertical, Mail, Plus, Trash2, UserPlus, Users, X } from 'lucide-react';
import { es } from '../i18n/es';
import type { CardRecord, HouseholdMemberRecord, PaymentSpaceRecord } from '../lib/kuotaStore';
import type { AccentTheme } from '../lib/theme';

interface FamilySpacesViewProps {
  accent: AccentTheme;
  spaces: PaymentSpaceRecord[];
  cards: CardRecord[];
  members: HouseholdMemberRecord[];
  onCreateSpace: (name: string) => void;
  onDeleteSpace: (spaceId: string) => void;
  onAssignCardSpace: (cardId: string, spaceId: string | null) => void;
  onInviteMember: (spaceId: string, email: string) => void;
  onRemoveMember: (memberId: string) => void;
}

function MiniPlasticCard({
  card,
  onDragStart,
  onReturnPersonal,
}: {
  card: CardRecord;
  onDragStart: (e: DragEvent<HTMLDivElement>, cardId: string) => void;
  onReturnPersonal?: () => void;
}) {
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, card.id)}
      className="group relative flex cursor-grab active:cursor-grabbing items-center justify-between gap-2.5 overflow-hidden rounded-xl border border-white/15 bg-[#121620] p-3 transition hover:border-white/30"
      style={{
        backgroundImage: `linear-gradient(135deg, ${card.colorHex}26 0%, transparent 65%)`,
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <GripVertical className="h-4 w-4 shrink-0 text-[#64748B] group-hover:text-white" />
        <div
          className="h-7 w-10 shrink-0 rounded-md border border-white/15"
          style={{ backgroundColor: `${card.colorHex}55` }}
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{card.name}</p>
          <p className="text-[11px] text-[#94A3B8]">
            {card.network.toUpperCase()} · Vence día {card.dueDay}
          </p>
        </div>
      </div>

      {onReturnPersonal && (
        <button
          type="button"
          onClick={onReturnPersonal}
          title="Devolver a Personal"
          className="rounded p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function FamilySpacesView({
  accent,
  spaces,
  cards,
  members,
  onCreateSpace,
  onDeleteSpace,
  onAssignCardSpace,
  onInviteMember,
  onRemoveMember,
}: FamilySpacesViewProps) {
  const [spaceName, setSpaceName] = useState('');
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [inviteBySpace, setInviteBySpace] = useState<Record<string, string>>({});

  const sharedSpaces = spaces.filter((s) => s.spaceType !== 'personal');
  const personalSpaceIds = new Set(spaces.filter((s) => s.spaceType === 'personal').map((s) => s.id));
  const personalCards = cards.filter((c) => !c.spaceId || personalSpaceIds.has(c.spaceId));

  const handleDragStart = (e: DragEvent<HTMLDivElement>, cardId: string) => {
    e.dataTransfer.setData('text/plain', cardId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: DragEvent<HTMLElement>, targetSpaceId: string | null) => {
    e.preventDefault();
    setDragOverTarget(null);
    const cardId = e.dataTransfer.getData('text/plain');
    if (cardId) {
      onAssignCardSpace(cardId, targetSpaceId);
    }
  };

  const handleCreateSpace = (e: FormEvent) => {
    e.preventDefault();
    if (!spaceName.trim()) return;
    onCreateSpace(spaceName.trim());
    setSpaceName('');
  };

  const handleInvite = (spaceId: string, e: FormEvent) => {
    e.preventDefault();
    const email = (inviteBySpace[spaceId] ?? '').trim();
    if (!email) return;
    onInviteMember(spaceId, email);
    setInviteBySpace((prev) => ({ ...prev, [spaceId]: '' }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">{es.family.title}</h1>
          <p className="text-sm text-[#94A3B8]">
            Arrastrá tus tarjetas desde Personal hacia cualquier espacio compartido e invitá personas por email.
          </p>
        </div>

        <form onSubmit={handleCreateSpace} className="flex items-center gap-2">
          <input
            value={spaceName}
            onChange={(e) => setSpaceName(e.target.value)}
            placeholder="Nuevo espacio (ej. Familia, Viaje)..."
            className="w-56 rounded-lg border border-white/10 bg-[#171B24] px-3 py-1.5 text-sm text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium text-white"
            style={{ backgroundColor: accent.hex }}
          >
            <Plus className="h-4 w-4" />
            Crear espacio
          </button>
        </form>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Columna izquierda: Personal */}
        <aside
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverTarget('personal');
          }}
          onDragLeave={() => setDragOverTarget(null)}
          onDrop={(e) => handleDrop(e, null)}
          className={`lg:col-span-4 rounded-2xl border p-4 space-y-3 transition ${
            dragOverTarget === 'personal'
              ? 'border-white/50 bg-[#1B2130]'
              : 'border-white/10 bg-[#171B24]'
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div>
              <h2 className="text-sm font-semibold text-white">Personal</h2>
              <p className="text-[11px] text-[#64748B]">Solo visibles para vos</p>
            </div>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-[#CBD5E1]">
              {personalCards.length}
            </span>
          </div>

          {personalCards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-[#64748B]">
              Todas tus tarjetas están en espacios compartidos. Arrastrá una acá para devolverla a Personal.
            </div>
          ) : (
            <div className="space-y-2.5">
              {personalCards.map((card) => (
                <MiniPlasticCard key={card.id} card={card} onDragStart={handleDragStart} />
              ))}
            </div>
          )}
        </aside>

        {/* Área derecha: Espacios compartidos */}
        <section className="lg:col-span-8 grid gap-4 md:grid-cols-2">
          {sharedSpaces.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-dashed border-white/15 bg-[#171B24]/60 p-10 text-center space-y-2">
              <Users className="mx-auto h-7 w-7 text-[#64748B]" />
              <p className="text-sm font-medium text-white">Todavía no creaste espacios compartidos</p>
              <p className="text-xs text-[#94A3B8]">
                Creá un espacio como &ldquo;Familia&rdquo; o &ldquo;Pareja&rdquo; arriba a la derecha y arrastrá tus tarjetas ahí.
              </p>
            </div>
          ) : (
            sharedSpaces.map((sp) => {
              const spCards = cards.filter((c) => c.spaceId === sp.id);
              const spMembers = members.filter((m) => m.spaceId === sp.id);
              const isOver = dragOverTarget === sp.id;

              return (
                <div
                  key={sp.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverTarget(sp.id);
                  }}
                  onDragLeave={() => setDragOverTarget(null)}
                  onDrop={(e) => handleDrop(e, sp.id)}
                  className={`rounded-2xl border p-4 space-y-4 transition ${
                    isOver ? 'bg-[#1D2436]' : 'border-white/10 bg-[#171B24]'
                  }`}
                  style={isOver ? { borderColor: accent.hex } : undefined}
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <div>
                      <h3 className="text-base font-semibold text-white">{sp.name}</h3>
                      <p className="text-[11px] text-[#64748B]">{spCards.length} tarjeta(s) · {spMembers.length} miembro(s)</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteSpace(sp.id)}
                      className="rounded p-1 text-rose-400/70 hover:bg-rose-500/10 hover:text-rose-300"
                      title="Eliminar espacio"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Tarjetas del espacio */}
                  <div className="space-y-2 min-h-[76px]">
                    {spCards.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-[#64748B]">
                        Arrastrá tarjetas desde Personal acá
                      </div>
                    ) : (
                      spCards.map((card) => (
                        <MiniPlasticCard
                          key={card.id}
                          card={card}
                          onDragStart={handleDragStart}
                          onReturnPersonal={() => onAssignCardSpace(card.id, null)}
                        />
                      ))
                    )}
                  </div>

                  {/* Miembros del espacio */}
                  <div className="border-t border-white/10 pt-3 space-y-2.5">
                    <p className="text-xs font-medium text-[#CBD5E1]">Personas en {sp.name}</p>
                    <form onSubmit={(e) => handleInvite(sp.id, e)} className="flex gap-1.5">
                      <input
                        type="email"
                        value={inviteBySpace[sp.id] ?? ''}
                        onChange={(e) =>
                          setInviteBySpace((prev) => ({ ...prev, [sp.id]: e.target.value }))
                        }
                        placeholder="Invitar por email..."
                        className="flex-1 rounded-lg border border-white/10 bg-[#0F1218] px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white"
                        style={{ backgroundColor: accent.hex }}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Invitar
                      </button>
                    </form>

                    {spMembers.length > 0 && (
                      <div className="space-y-1.5">
                        {spMembers.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[#0F1218] px-2.5 py-1.5 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Mail className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                              <span className="truncate text-white">{m.email}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  m.status === 'pending'
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {m.status === 'pending' ? 'Pendiente' : 'Activo'}
                              </span>
                              <button
                                type="button"
                                onClick={() => onRemoveMember(m.id)}
                                className="text-rose-400/70 hover:text-rose-300"
                                title="Quitar"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}

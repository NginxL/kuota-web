import { useState, type DragEvent, type FormEvent } from 'react';
import { Check, GripVertical, Mail, Plus, Trash2, UserPlus, Users, X } from 'lucide-react';
import { es } from '../i18n/es';
import type { CardRecord, HouseholdMemberRecord, PaymentSpaceRecord } from '../lib/kuotaStore';
import type { AccentTheme } from '../lib/theme';

interface FamilySpacesViewProps {
  currentUserId: string;
  userEmail: string;
  accent: AccentTheme;
  spaces: PaymentSpaceRecord[];
  cards: CardRecord[];
  members: HouseholdMemberRecord[];
  onCreateSpace: (name: string) => void;
  onDeleteSpace: (spaceId: string) => void;
  onAssignCardSpace: (cardId: string, spaceId: string | null) => void;
  onInviteMember: (spaceId: string, email: string) => void;
  onRemoveMember: (memberId: string) => void;
  onRespondInvite: (inviteId: string, accept: boolean) => void;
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
      className="group flex cursor-grab active:cursor-grabbing items-center justify-between gap-2 rounded-lg border border-white/15 bg-[#121620] px-2.5 py-1.5 transition hover:border-white/30"
      style={{ borderLeftWidth: '3px', borderLeftColor: card.colorHex }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#64748B] group-hover:text-white" />
        <span className="truncate text-xs font-semibold text-white">{card.name}</span>
        <span className="shrink-0 text-[10px] text-[#64748B]">
          {card.network.toUpperCase()} · Vence {card.dueDay}
        </span>
      </div>

      {onReturnPersonal && (
        <button
          type="button"
          onClick={onReturnPersonal}
          title="Devolver a Personal"
          className="rounded p-0.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

export function FamilySpacesView({
  currentUserId,
  userEmail,
  accent,
  spaces,
  cards,
  members,
  onCreateSpace,
  onDeleteSpace,
  onAssignCardSpace,
  onInviteMember,
  onRemoveMember,
  onRespondInvite,
}: FamilySpacesViewProps) {
  const [spaceName, setSpaceName] = useState('');
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [membersModalSpaceId, setMembersModalSpaceId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');

  const sharedSpaces = spaces.filter((s) => s.spaceType !== 'personal');
  const personalSpaceIds = new Set(spaces.filter((s) => s.spaceType === 'personal').map((s) => s.id));
  const personalCards = cards.filter((c) => !c.spaceId || personalSpaceIds.has(c.spaceId));

  const incomingInvites = members.filter(
    (m) => m.status === 'pending' && m.email.toLowerCase() === userEmail.toLowerCase(),
  );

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

  const modalSpace = sharedSpaces.find((s) => s.id === membersModalSpaceId) ?? null;
  const modalSpaceMembers = modalSpace
    ? members.filter((m) => m.spaceId === modalSpace.id)
    : [];
  const isInvitedViewer = modalSpaceMembers.some(
    (m) => m.email.toLowerCase() === userEmail.toLowerCase(),
  );
  const ownerDisplay = isInvitedViewer
    ? modalSpaceMembers.find((m) => m.inviterEmail || m.inviterName)?.inviterEmail ||
      modalSpaceMembers[0]?.inviterName ||
      'Creador del espacio'
    : userEmail;
  const activeMembers = modalSpaceMembers.filter((m) => m.status !== 'pending');
  const pendingInvites = modalSpaceMembers.filter((m) => m.status === 'pending');

  const handleInviteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!modalSpace || !inviteEmail.trim()) return;
    onInviteMember(modalSpace.id, inviteEmail.trim());
    setInviteEmail('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">{es.family.title}</h1>
          <p className="text-sm text-[#94A3B8]">
            Arrastrá tarjetas desde Personal hacia tus espacios compartidos.
          </p>
        </div>

        <form onSubmit={handleCreateSpace} className="flex items-center gap-2">
          <input
            value={spaceName}
            onChange={(e) => setSpaceName(e.target.value)}
            placeholder="Nuevo espacio (ej. Casa, Familia)..."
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

      {/* Invitaciones entrantes pendientes */}
      {incomingInvites.length > 0 && (
        <div className="space-y-2">
          {incomingInvites.map((inv) => {
            const sp = spaces.find((s) => s.id === inv.spaceId);
            return (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs"
              >
                <span className="text-amber-200">
                  Te invitó{' '}
                  <strong>{inv.inviterName || inv.inviterEmail || 'Alguien'}</strong>{' '}
                  al espacio <strong>{sp?.name ?? 'Compartido'}</strong>.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRespondInvite(inv.id, true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 font-medium text-white"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Aceptar
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondInvite(inv.id, false)}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-white"
                  >
                    Rechazar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Columna izquierda: Personal */}
        <aside
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverTarget('personal');
          }}
          onDragLeave={() => setDragOverTarget(null)}
          onDrop={(e) => handleDrop(e, null)}
          className={`lg:col-span-4 rounded-2xl border p-3.5 space-y-2.5 transition ${
            dragOverTarget === 'personal'
              ? 'border-white/50 bg-[#1B2130]'
              : 'border-white/10 bg-[#171B24]'
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Personal</h2>
              <p className="text-[11px] text-[#64748B]">Solo visibles para vos</p>
            </div>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-[#CBD5E1]">
              {personalCards.length}
            </span>
          </div>

          {personalCards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-[#64748B]">
              Arrastrá una tarjeta acá para devolverla a Personal.
            </div>
          ) : (
            <div className="space-y-1.5">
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
                Creá un espacio como &ldquo;Casa&rdquo; o &ldquo;Familia&rdquo; arriba a la derecha y arrastrá tus tarjetas ahí.
              </p>
            </div>
          ) : (
            sharedSpaces.map((sp) => {
              const spCards = cards.filter((c) => c.spaceId === sp.id);
              const spMembers = members.filter((m) => m.spaceId === sp.id);
              const isOwner = sp.ownerId === currentUserId || sp.ownerId === 'me';
              const activeCount = 1 + spMembers.filter((m) => m.status !== 'pending').length;
              const pendingCount = spMembers.filter((m) => m.status === 'pending').length;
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
                  className={`rounded-2xl border p-4 space-y-3 transition ${
                    isOver ? 'bg-[#1D2436]' : 'border-white/10 bg-[#171B24]'
                  }`}
                  style={isOver ? { borderColor: accent.hex } : undefined}
                >
                  <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div>
                      <h3 className="text-base font-semibold text-white">{sp.name}</h3>
                      <p className="text-[11px] text-[#64748B]">
                        {spCards.length} tarjeta(s) · {activeCount} miembro{activeCount === 1 ? '' : 's'}
                        {pendingCount > 0 ? ` · ${pendingCount} pendiente(s)` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setMembersModalSpaceId(sp.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white hover:bg-white/10"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Miembros
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => onDeleteSpace(sp.id)}
                          className="rounded p-1 text-rose-400/70 hover:bg-rose-500/10 hover:text-rose-300"
                          title="Eliminar espacio"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tarjetas compactas del espacio */}
                  <div className="space-y-1.5 min-h-[56px]">
                    {spCards.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-white/10 p-3 text-center text-xs text-[#64748B]">
                        Arrastrá tarjetas desde Personal acá
                      </div>
                    ) : (
                      spCards.map((card) => {
                        const canRemoveCard =
                          isOwner || !card.userId || card.userId === currentUserId;
                        return (
                          <MiniPlasticCard
                            key={card.id}
                            card={card}
                            onDragStart={handleDragStart}
                            onReturnPersonal={
                              canRemoveCard
                                ? () => onAssignCardSpace(card.id, null)
                                : undefined
                            }
                          />
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>

      {/* Modal de Miembros e Invitaciones */}
      {modalSpace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#171B24] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                Miembros de {modalSpace.name}
              </h3>
              <button
                type="button"
                onClick={() => setMembersModalSpaceId(null)}
                className="text-[#94A3B8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} className="flex gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Invitar por email..."
                className="flex-1 rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-white"
                style={{ backgroundColor: accent.hex }}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Invitar
              </button>
            </form>

            {/* Sección 1: Miembros activos */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Miembros activos ({1 + activeMembers.length})
              </p>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-[#0F1218] px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                    <span className="truncate text-white">{ownerDisplay}</span>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                    Dueño · Activo
                  </span>
                </div>

                {activeMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-lg bg-[#0F1218] px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                      <span className="truncate text-white">{m.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                        Activo
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveMember(m.id)}
                        className="text-rose-400/70 hover:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Sección 2: Invitaciones pendientes */}
            <div className="space-y-2 border-t border-white/10 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Invitaciones pendientes ({pendingInvites.length})
              </p>
              {pendingInvites.length === 0 ? (
                <p className="text-xs text-[#64748B]">No hay invitaciones pendientes.</p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {pendingInvites.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg bg-[#0F1218] px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-amber-400/70" />
                        <span className="truncate text-white">{m.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                          Pendiente
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveMember(m.id)}
                          className="text-rose-400/70 hover:text-rose-300"
                          title="Cancelar invitación"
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
        </div>
      )}
    </div>
  );
}

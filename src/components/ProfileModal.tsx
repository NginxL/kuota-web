import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { KeyRound, ShieldCheck, Upload, X } from 'lucide-react';
import { es } from '../i18n/es';
import { supabase } from '../lib/supabase';
import type { AccentTheme } from '../lib/theme';

interface ProfileModalProps {
  isOpen: boolean;
  isDemo: boolean;
  userEmail: string;
  fullName: string;
  avatarUrl: string | null;
  accent: AccentTheme;
  onClose: () => void;
  onUpdateProfile: (next: { fullName?: string; avatarUrl?: string | null }) => void;
}

export function ProfileModal({
  isOpen,
  isDemo,
  userEmail,
  fullName,
  avatarUrl,
  accent,
  onClose,
  onUpdateProfile,
}: ProfileModalProps) {
  const [nameInput, setNameInput] = useState(fullName);
  const [emailInput, setEmailInput] = useState(userEmail);
  const [passwordInput, setPasswordInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // TOTP MFA state
  const [totpQr, setTotpQr] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpFactorId, setTotpFactorId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [mfaVerified, setMfaVerified] = useState(false);

  useEffect(() => {
    setNameInput(fullName);
    setEmailInput(userEmail);
  }, [fullName, userEmail]);

  useEffect(() => {
    if (!isOpen || isDemo || !supabase) return;
    supabase.auth.mfa.listFactors().then(({ data }) => {
      if (data?.totp && data.totp.some((f) => f.status === 'verified')) {
        setMfaVerified(true);
      }
    });
  }, [isOpen, isDemo]);

  if (!isOpen) return null;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    onUpdateProfile({ fullName: nameInput.trim() });

    if (isDemo || !supabase) {
      setStatusMsg('Nombre actualizado en modo demo.');
      return;
    }

    const updates: { email?: string; password?: string; data?: { full_name: string } } = {
      data: { full_name: nameInput.trim() },
    };
    if (emailInput.trim() && emailInput.trim() !== userEmail) {
      updates.email = emailInput.trim();
    }
    if (passwordInput.trim().length >= 8) {
      updates.password = passwordInput.trim();
    }

    const { error } = await supabase.auth.updateUser(updates);
    if (error) {
      setStatusMsg(error.message);
    } else {
      setPasswordInput('');
      setStatusMsg('Perfil actualizado correctamente.');
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isDemo || !supabase) {
      setStatusMsg(es.profile.demoProfileNote);
      return;
    }

    const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
    const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
    if (!ALLOWED_MIME.has(file.type)) {
      setStatusMsg('Formato no permitido. Usá PNG, JPG o WEBP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setStatusMsg('La imagen supera el máximo permitido (2 MB).');
      return;
    }

    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return;

    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${uid}/avatar.${ext}`;
    const { error: uploadErr } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
    if (uploadErr) {
      setStatusMsg(uploadErr.message);
      return;
    }

    const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
    onUpdateProfile({ avatarUrl: pub.publicUrl });
    await supabase.from('profiles').update({ avatar_url: pub.publicUrl }).eq('id', uid);
    setStatusMsg('Foto de perfil actualizada.');
  };

  const handleEnrollTotp = async () => {
    if (isDemo || !supabase) {
      setStatusMsg(es.profile.demoProfileNote);
      return;
    }
    const { data: existingFactors } = await supabase.auth.mfa.listFactors();
    const unverified = existingFactors?.totp?.filter((f) => f.status !== 'verified') ?? [];
    for (const f of unverified) {
      await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Kuota TOTP' });
    if (error) {
      setStatusMsg(error.message);
      return;
    }
    setTotpFactorId(data.id);
    setTotpQr(data.totp.qr_code);
    setTotpSecret(data.totp.secret);
  };

  const handleVerifyTotp = async () => {
    if (!supabase || !totpFactorId || !totpCode.trim()) return;
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: totpFactorId,
      code: totpCode.trim(),
    });
    if (error) {
      setStatusMsg(error.message);
    } else {
      setMfaVerified(true);
      setTotpQr(null);
      setTotpSecret(null);
      setTotpCode('');
      setStatusMsg(es.profile.mfaEnabled);
    }
  };

  const handleRegisterPasskey = async () => {
    if (isDemo || !supabase) {
      setStatusMsg(es.profile.demoProfileNote);
      return;
    }
    if (!window.PublicKeyCredential) {
      setStatusMsg('Tu navegador no soporta WebAuthn / Passkeys.');
      return;
    }
    try {
      const mfaAny = supabase.auth.mfa as unknown as {
        webauthn?: {
          register?: (opts: { friendlyName?: string }) => Promise<{ error?: { message: string } | null }>;
        };
      };
      if (mfaAny.webauthn?.register) {
        const { error } = await mfaAny.webauthn.register({ friendlyName: 'Kuota Passkey' });
        if (error) {
          setStatusMsg(error.message);
          return;
        }
        setStatusMsg('Passkey registrada correctamente.');
        return;
      }
      const { error } = await supabase.auth.mfa.enroll({
        factorType: 'webauthn' as 'totp',
        friendlyName: 'Kuota Passkey',
      });
      if (error) {
        setStatusMsg(
          error.message.toLowerCase().includes('disabled for webauthn')
            ? 'Passkeys (WebAuthn) está deshabilitado en Supabase Dashboard → Authentication → MFA.'
            : error.message,
        );
        return;
      }
      setStatusMsg('Passkey registrada correctamente.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : es.profile.passkeysHint);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#171B24] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{es.profile.title}</h2>
          <button type="button" onClick={onClose} className="text-[#94A3B8] hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {isDemo && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {es.profile.demoProfileNote}
          </div>
        )}

        {/* Avatar */}
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Avatar" className="h-14 w-14 rounded-full object-cover border border-white/15" />
          ) : (
            <div
              className="flex h-14 w-14 items-center justify-center rounded-full text-lg font-semibold text-white"
              style={{ backgroundColor: accent.hex }}
            >
              {(nameInput || userEmail || 'K')[0].toUpperCase()}
            </div>
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white hover:bg-white/10">
            <Upload className="h-3.5 w-3.5" />
            {es.profile.uploadAvatarBtn}
            <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
          </label>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]">{es.profile.fullNameLabel}</label>
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]">{es.profile.emailLabel}</label>
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]">{es.profile.passwordLabel}</label>
            <input
              type="password"
              minLength={8}
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Mínimo 8 caracteres (opcional)"
              className="w-full rounded-lg border border-white/10 bg-[#0F1218] px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg px-4 py-2 text-sm font-medium text-white"
            style={{ backgroundColor: accent.hex }}
          >
            {es.app.save}
          </button>
        </form>

        {/* 2FA TOTP & Passkeys */}
        <div className="border-t border-white/10 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              {es.profile.mfaTitle}
            </div>
            {mfaVerified ? (
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-300">
                {es.profile.mfaEnabled}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleEnrollTotp}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs text-white"
              >
                {es.profile.enableTotpBtn}
              </button>
            )}
          </div>

          {totpQr && (
            <div className="rounded-lg border border-white/10 bg-[#0F1218] p-3 space-y-2">
              <img src={totpQr} alt="QR TOTP" className="mx-auto h-36 w-36 rounded bg-white p-1" />
              {totpSecret && (
                <div className="rounded border border-white/10 bg-[#171B24] px-2.5 py-2 text-[11px] text-[#94A3B8] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span>¿No podés escanear el QR? Ingresá esta clave manual:</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(totpSecret);
                        setStatusMsg('Clave secreta TOTP copiada.');
                      }}
                      className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-white hover:bg-white/10"
                    >
                      Copiar
                    </button>
                  </div>
                  <p className="break-all font-mono text-xs text-white select-all">{totpSecret}</p>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder={es.profile.totpCodePlaceholder}
                  className="flex-1 rounded border border-white/10 bg-[#171B24] px-3 py-1.5 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={handleVerifyTotp}
                  className="rounded px-3 py-1.5 text-xs font-medium text-white"
                  style={{ backgroundColor: accent.hex }}
                >
                  {es.profile.verifyTotpBtn}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <KeyRound className="h-4 w-4 text-sky-400" />
              {es.profile.passkeysTitle}
            </div>
            <button
              type="button"
              onClick={handleRegisterPasskey}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs text-white"
            >
              {es.profile.registerPasskeyBtn}
            </button>
          </div>
        </div>

        {statusMsg && <p className="text-xs text-sky-300">{statusMsg}</p>}
      </div>
    </div>
  );
}

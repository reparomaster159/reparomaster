import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Fingerprint, LogOut, UserCog, Wrench } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { useAuth } from '@/data/auth';
import ProfileScreen from '@/screens/ProfileScreen';

export default function AppHeader() {
  const { profile, isAdmin, logout, biometricSupported, biometricEnabled, enableBiometric, disableBiometric } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  async function toggleBiometric() {
    setMenuOpen(false);
    if (biometricEnabled) {
      if (window.confirm('Desativar a entrada com digital?')) disableBiometric();
      return;
    }
    const error = await enableBiometric();
    window.alert(error ?? 'Digital ativada. Da próxima vez que abrir o app, entre com ela.');
  }

  return (
    <header className="sticky top-0 z-20 border-b border-petrol-line bg-petrol/95 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-md items-center gap-2 px-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-lg shadow-accent/20">
          <Wrench className="h-5 w-5" strokeWidth={2.4} />
        </span>
        <h1 className="min-w-0 flex-1 truncate text-base font-bold tracking-tight text-white">ReparoMaster</h1>

        {profile && (
          <>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Meu perfil"
              aria-expanded={menuOpen}
              className="flex min-w-0 shrink items-center gap-2 rounded-xl py-1 pl-2 hover:bg-petrol-soft"
            >
              <span className="min-w-0 max-w-[6.5rem] text-right leading-tight">
                <span className="block truncate text-sm font-semibold text-white">{profile.fullName}</span>
                <span className="block truncate text-[11px] text-slate-400">{isAdmin ? 'Administrador' : 'Técnico'}</span>
              </span>
              <Avatar name={profile.fullName} photo={profile.photo} size={40} />
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Sair"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-300 ring-1 ring-petrol-line hover:bg-petrol-soft"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </>
        )}

        {menuOpen && profile && (
          <>
            <button type="button" aria-label="Fechar menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-5 top-14 z-20 w-64 space-y-3 rounded-2xl bg-petrol-card p-4 shadow-xl ring-1 ring-petrol-line">
              <div className="flex items-center gap-3">
                <Avatar name={profile.fullName} photo={profile.photo} size={48} />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">{profile.fullName}</p>
                  <p className="truncate text-xs text-slate-400">
                    {isAdmin ? 'Administrador' : 'Técnico'} · @{profile.username}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setProfileOpen(true);
                }}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-petrol text-sm font-semibold text-slate-100 ring-1 ring-petrol-line"
              >
                <UserCog className="h-4 w-4" />
                Editar meus dados
              </button>
              {biometricSupported && (
                <button
                  type="button"
                  onClick={() => void toggleBiometric()}
                  className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold ring-1 ${
                    biometricEnabled ? 'bg-accent text-accent-ink ring-accent' : 'bg-petrol text-slate-100 ring-petrol-line'
                  }`}
                >
                  <Fingerprint className="h-4 w-4" />
                  {biometricEnabled ? 'Digital ativada (desativar)' : 'Ativar digital'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
      {profileOpen && createPortal(<ProfileScreen onClose={() => setProfileOpen(false)} />, document.body)}
    </header>
  );
}

import { useState } from 'react';
import { Copy, KeyRound, RefreshCw, Trash2, Users } from 'lucide-react';
import Avatar from '@/components/Avatar';
import EmptyState from '@/components/EmptyState';
import PageHeader from '@/components/PageHeader';
import { errorClass, secondaryButtonClass } from '@/components/formStyles';
import { useAuth } from '@/data/auth';
import { useApp } from '@/data/store';

// Equipe: o administrador vê todos e o código de convite; o técnico vê só o próprio cadastro
export default function TeamScreen() {
  const { profile, isAdmin } = useAuth();
  const { team, inviteCode, deleteVendor, regenerateInviteCode, goBack } = useApp();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const vendors = team.filter((member) => member.role === 'vendedor');
  const admins = team.filter((member) => member.role === 'admin');
  const mine = team.find((member) => member.id === profile?.id) ?? profile;

  async function copyCode() {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copie o código:', inviteCode);
    }
  }

  async function handleRegenerate() {
    if (!window.confirm('Gerar um novo código? O código antigo deixa de valer para novos cadastros.')) return;
    setError('');
    const result = await regenerateInviteCode();
    if (result) setError(result);
    else setNotice('Novo código gerado.');
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Excluir o técnico "${name}"? Ele perde o acesso ao app.`)) return;
    setError('');
    setNotice('');
    const result = await deleteVendor(id);
    if (result) setError(result);
    else setNotice('Técnico excluído.');
  }

  // Técnico: só o próprio cadastro. Nada do administrador, dos outros técnicos nem o código de convite.
  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Meu cadastro" title="Equipe" onBack={goBack} />
        {mine && (
          <section className="space-y-3 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
            <div className="flex items-center gap-3">
              <Avatar name={mine.fullName} photo={mine.photo} size={56} />
              <div className="min-w-0">
                <p className="truncate font-semibold text-white">{mine.fullName}</p>
                <p className="truncate text-xs text-slate-400">Técnico · @{mine.username}</p>
              </div>
            </div>
            <div className="space-y-1.5 text-sm text-slate-300">
              {mine.cpf && <p>CPF {mine.cpf}</p>}
              {mine.phone && <p>{mine.phone}</p>}
              {mine.email && <p className="break-all">{mine.email}</p>}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Administração" title="Equipe" onBack={goBack} />

      <section className="space-y-3 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
        <h3 className="flex items-center gap-2 font-semibold text-white">
          <KeyRound className="h-5 w-5 text-accent" />
          Código de convite
        </h3>
        <p className="rounded-xl bg-petrol px-4 py-3 text-center text-2xl font-bold tracking-[0.3em] text-white ring-1 ring-petrol-line">
          {inviteCode ?? '--------'}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={() => void copyCode()} disabled={!inviteCode} className={`${secondaryButtonClass} flex-1`}>
            <Copy className="h-4 w-4" />
            {copied ? 'Copiado' : 'Copiar'}
          </button>
          <button type="button" onClick={() => void handleRegenerate()} className={`${secondaryButtonClass} flex-1`}>
            <RefreshCw className="h-4 w-4" />
            Novo código
          </button>
        </div>
      </section>

      {notice && (
        <p className="rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40">{notice}</p>
      )}
      {error && <p className={errorClass}>{error}</p>}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Administradores ({admins.length})</h3>
        <ul className="space-y-3">
          {admins.map((member) => (
            <li key={member.id} className="flex items-center gap-3 rounded-2xl bg-petrol-card p-4 ring-1 ring-petrol-line">
              <Avatar name={member.fullName} photo={member.photo} size={48} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">
                  {member.fullName}
                  {member.id === profile?.id ? ' (você)' : ''}
                </p>
                <p className="truncate text-xs text-slate-400">@{member.username}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Técnicos ({vendors.length})</h3>
        {vendors.length === 0 ? (
          <EmptyState icon={Users} text="Nenhum técnico ainda. Passe o código de convite para o técnico se cadastrar." />
        ) : (
          <ul className="space-y-3">
            {vendors.map((member) => (
              <li key={member.id} className="flex items-center gap-3 rounded-2xl bg-petrol-card p-4 ring-1 ring-petrol-line">
                <Avatar name={member.fullName} photo={member.photo} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-white">{member.fullName}</p>
                  <p className="truncate text-xs text-slate-400">
                    @{member.username}
                    {member.phone ? ` · ${member.phone}` : ''}
                  </p>
                  {member.cpf && <p className="truncate text-xs text-slate-400">CPF {member.cpf}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(member.id, member.fullName)}
                  aria-label={`Excluir ${member.fullName}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-red-300 ring-1 ring-petrol-line"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

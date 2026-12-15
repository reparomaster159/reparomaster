import { useState, type FormEvent } from 'react';
import { Lock, Mail, MapPin, Pencil, Phone, Plus, Trash2, UserRound, Users, X } from 'lucide-react';
import { useAuth } from '@/data/auth';
import { displayCodeFor, nextCodeFor, useApp } from '@/data/store';
import type { Client, ClientInput, DocumentType } from '@/data/types';
import { formatCity } from '@/lib/format';
import { formatBR, todayISO } from '@/lib/dates';
import { DOCUMENT_INFO, maskDocument, onlyDigits } from '@/lib/masks';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import TextField, { TextAreaField } from '@/components/TextField';
import { errorClass, labelClass, primaryButtonClass, secondaryButtonClass } from '@/components/formStyles';

const newForm = (): ClientInput => ({
  name: '',
  documentType: 'cpf',
  document: '',
  registeredAt: todayISO(),
  contact: '',
  phone: '',
  email: '',
  cep: '',
  address: '',
  number: '',
  district: '',
  city: '',
  state: '',
  notes: '',
});

export default function ClientsScreen() {
  const { clients, addClient, updateClient, deleteClient, goBack } = useApp();
  const { isAdmin } = useAuth();
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ClientInput>(newForm);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const set = (key: keyof ClientInput) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  function changeDocumentType(type: DocumentType) {
    setForm((prev) => ({ ...prev, documentType: type, document: maskDocument(type, prev.document) }));
  }

  function openNew() {
    setEditingId(null);
    setForm(newForm());
    setError('');
    setNotice('');
    setShowForm(true);
  }

  function openEdit(client: Client) {
    setEditingId(client.id);
    setForm({ ...client, registeredAt: client.registeredAt || todayISO() });
    setError('');
    setNotice('');
    setShowForm(true);
    window.scrollTo(0, 0);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Informe o nome do cliente.');
      return;
    }
    if (!form.registeredAt) {
      setError('Informe a data de cadastro.');
      return;
    }
    const info = DOCUMENT_INFO[form.documentType];
    const digits = onlyDigits(form.document).length;
    if (digits > 0 && digits !== info.digits) {
      setError(`O ${info.label} precisa ter ${info.digits} números.`);
      return;
    }
    const input: ClientInput = {
      name: form.name.trim(),
      documentType: form.documentType,
      document: form.document.trim(),
      registeredAt: form.registeredAt,
      contact: form.contact.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      cep: form.cep.trim(),
      address: form.address.trim(),
      number: form.number.trim(),
      district: form.district.trim(),
      city: form.city.trim(),
      state: form.state.trim().toUpperCase(),
      notes: form.notes.trim(),
    };
    setSaving(true);
    const result = editingId ? await updateClient(editingId, input) : await addClient(input);
    setSaving(false);
    if (result) {
      setError(result);
      return;
    }
    closeForm();
  }

  async function handleDelete(client: Client) {
    if (!window.confirm(`Excluir o cliente "${client.name}"?`)) return;
    setNotice((await deleteClient(client.id)) ?? '');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cadastro"
        title="Clientes"
        onBack={goBack}
        action={
          isAdmin ? (
            <button type="button" onClick={showForm ? closeForm : openNew} className={secondaryButtonClass}>
              {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showForm ? 'Fechar' : 'Novo cliente'}
            </button>
          ) : undefined
        }
      />

      {!isAdmin && (
        <p className="flex items-start gap-2 rounded-xl bg-petrol-card px-4 py-3 text-sm text-slate-300 ring-1 ring-petrol-line">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          Somente leitura.
        </p>
      )}

      {showForm && isAdmin && (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
          <h3 className="font-semibold text-white">{editingId ? 'Editar cliente' : 'Novo cliente'}</h3>
          {!editingId && (
            <p className="rounded-xl bg-petrol px-4 py-3 text-sm text-slate-200 ring-1 ring-petrol-line">
              Número do cliente: <span className="font-bold text-white">{nextCodeFor(clients, 'CL')}</span>
              <span className="text-slate-400"> (automático)</span>
            </p>
          )}
          <TextField id="cli-data" label="Data de cadastro *" value={form.registeredAt} onChange={set('registeredAt')} type="date" />
          <TextField id="cli-nome" label="Nome / Razão social *" value={form.name} onChange={set('name')} placeholder="Ex.: Hospital Santa Rita" />
          <div>
            <span className={labelClass}>Tipo de documento</span>
            <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de documento">
              {(['cpf', 'cnpj'] as DocumentType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={form.documentType === type}
                  onClick={() => changeDocumentType(type)}
                  className={`min-h-12 rounded-xl text-sm font-bold ring-1 transition-colors duration-200 ${
                    form.documentType === type
                      ? 'bg-accent text-accent-ink ring-accent'
                      : 'bg-petrol text-slate-200 ring-petrol-line hover:bg-petrol-soft'
                  }`}
                >
                  {DOCUMENT_INFO[type].label}
                </button>
              ))}
            </div>
          </div>
          <TextField
            id="cli-doc"
            label={DOCUMENT_INFO[form.documentType].label}
            value={form.document}
            onChange={(v) => setForm((prev) => ({ ...prev, document: maskDocument(prev.documentType, v) }))}
            inputMode="numeric"
            maxLength={DOCUMENT_INFO[form.documentType].pattern.length}
            placeholder={DOCUMENT_INFO[form.documentType].placeholder}
          />
          <TextField id="cli-contato" label="Responsável" value={form.contact} onChange={set('contact')} placeholder="Nome da pessoa de contato" />
          <TextField id="cli-tel" label="Telefone" value={form.phone} onChange={set('phone')} type="tel" placeholder="(37) 3200-0000" />
          <TextField id="cli-email" label="E-mail" value={form.email} onChange={set('email')} type="email" inputMode="email" placeholder="contato@empresa.com" />
          <TextField id="cli-cep" label="CEP" value={form.cep} onChange={set('cep')} inputMode="numeric" placeholder="35500-000" />
          <TextField id="cli-end" label="Endereço" value={form.address} onChange={set('address')} placeholder="Rua, avenida..." />
          <div className="grid grid-cols-2 gap-4">
            <TextField id="cli-num" label="Número" value={form.number} onChange={set('number')} />
            <TextField id="cli-bairro" label="Bairro" value={form.district} onChange={set('district')} />
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-4">
            <TextField id="cli-cidade" label="Cidade" value={form.city} onChange={set('city')} placeholder="Divinópolis" />
            <TextField id="cli-uf" label="UF" value={form.state} onChange={set('state')} maxLength={2} placeholder="MG" />
          </div>
          <TextAreaField id="cli-obs" label="Observações" value={form.notes} onChange={set('notes')} />
          {error && <p className={errorClass}>{error}</p>}
          <button type="submit" disabled={saving} className={`${primaryButtonClass} disabled:opacity-60`}>
            {editingId ? 'Salvar alterações' : 'Salvar cliente'}
          </button>
        </form>
      )}

      {notice && <p className={errorClass}>{notice}</p>}

      {clients.length === 0 ? (
        <EmptyState icon={Users} text={isAdmin ? 'Nenhum cliente cadastrado. Toque em “Novo cliente” para começar.' : 'Nenhum cliente cadastrado.'} />
      ) : (
        <ul className="space-y-3">
          {clients.map((client) => {
            const city = formatCity(client);
            const address = [client.address, client.number, client.district].filter(Boolean).join(', ');
            return (
              <li key={client.id} className="rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-petrol text-accent ring-1 ring-petrol-line">
                    <UserRound className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-white">
                      {displayCodeFor(clients, client, 'CL') ? `${displayCodeFor(clients, client, 'CL')} · ` : ''}
                      {client.name}
                    </p>
                    {client.document && (
                      <p className="mt-0.5 text-xs text-slate-400">
                        {DOCUMENT_INFO[client.documentType].label}: {client.document}
                      </p>
                    )}
                    {client.registeredAt && (
                      <p className="mt-0.5 text-xs text-slate-400">Cadastrado em {formatBR(client.registeredAt)}</p>
                    )}
                    <div className="mt-2 space-y-1.5 text-sm text-slate-300">
                      {client.contact && (
                        <p className="flex items-center gap-2">
                          <UserRound className="h-4 w-4 shrink-0 text-slate-400" />
                          {client.contact}
                        </p>
                      )}
                      {client.phone && (
                        <p className="flex items-center gap-2">
                          <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                          {client.phone}
                        </p>
                      )}
                      {client.email && (
                        <p className="flex items-center gap-2 break-all">
                          <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                          {client.email}
                        </p>
                      )}
                      {(city || address) && (
                        <p className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                          <span>
                            {address && <span className="block">{address}</span>}
                            {city && <span className="block">{city}{client.cep ? ` · CEP ${client.cep}` : ''}</span>}
                          </span>
                        </p>
                      )}
                    </div>
                    {client.notes && <p className="mt-3 text-xs italic text-slate-400">{client.notes}</p>}
                  </div>
                </div>
                {isAdmin && (
                  <div className="mt-4 flex gap-2 border-t border-petrol-line pt-3">
                    <button type="button" onClick={() => openEdit(client)} className={`${secondaryButtonClass} flex-1`}>
                      <Pencil className="h-4 w-4" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(client)}
                      aria-label={`Excluir ${client.name}`}
                      className={`${secondaryButtonClass} text-red-300`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

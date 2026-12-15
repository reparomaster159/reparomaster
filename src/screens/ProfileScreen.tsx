import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import PhotoField from '@/components/PhotoField';
import TextField from '@/components/TextField';
import { errorClass, primaryButtonClass, secondaryButtonClass } from '@/components/formStyles';
import { useAuth } from '@/data/auth';
import { useApp } from '@/data/store';
import { DOCUMENT_INFO, maskDocument, onlyDigits } from '@/lib/masks';
import { friendlyError, supabase } from '@/lib/supabase';

const cardClass = 'space-y-5 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line';
const okClass = 'rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40';

interface PersonForm {
  fullName: string;
  photo: string;
  cpf: string;
  phone: string;
  email: string;
  cep: string;
  address: string;
  number: string;
  district: string;
  city: string;
  state: string;
}

type CompanyForm = Record<string, string>;

const companyKeys = [
  'legal_name',
  'trade_name',
  'cnpj',
  'state_reg',
  'contact',
  'phone',
  'email',
  'cep',
  'address',
  'number',
  'district',
  'city',
  'state',
] as const;

// Tela para editar os próprios dados (e, para o primeiro administrador, os dados da empresa)
export default function ProfileScreen({ onClose }: { onClose: () => void }) {
  const { profile, isAdmin, refreshProfile } = useAuth();
  const { reload } = useApp();

  const [person, setPerson] = useState<PersonForm>({
    fullName: profile?.fullName ?? '',
    photo: profile?.photo ?? '',
    cpf: profile?.cpf ?? '',
    phone: profile?.phone ?? '',
    email: profile?.email ?? '',
    cep: profile?.cep ?? '',
    address: profile?.address ?? '',
    number: profile?.number ?? '',
    district: profile?.district ?? '',
    city: profile?.city ?? '',
    state: profile?.state ?? '',
  });
  const [personError, setPersonError] = useState('');
  const [personNotice, setPersonNotice] = useState('');
  const [personBusy, setPersonBusy] = useState(false);

  const [company, setCompany] = useState<CompanyForm | null>(null);
  const [isFirst, setIsFirst] = useState(false);
  const [companyError, setCompanyError] = useState('');
  const [companyNotice, setCompanyNotice] = useState('');
  const [companyBusy, setCompanyBusy] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    (async () => {
      const [first, row] = await Promise.all([
        supabase.rpc('is_first_admin'),
        supabase.from('companies').select('*').maybeSingle(),
      ]);
      if (!active) return;
      setIsFirst(first.error ? false : first.data === true);
      if (row.data) {
        const next: CompanyForm = {};
        for (const key of companyKeys) next[key] = ((row.data as Record<string, unknown>)[key] as string | undefined) ?? '';
        setCompany(next);
      }
    })().catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const setP = (key: keyof PersonForm) => (value: string) => setPerson((prev) => ({ ...prev, [key]: value }));
  const setC = (key: string) => (value: string) => setCompany((prev) => (prev ? { ...prev, [key]: value } : prev));

  async function savePerson(e: FormEvent) {
    e.preventDefault();
    setPersonNotice('');
    if (!person.fullName.trim()) return setPersonError('Informe o nome completo.');
    if (person.email.trim() && !/^\S+@\S+\.\S+$/.test(person.email.trim())) return setPersonError('Informe um e-mail válido.');
    if (person.cpf && onlyDigits(person.cpf).length !== DOCUMENT_INFO.cpf.digits) return setPersonError('Informe o CPF completo ou deixe em branco.');
    setPersonError('');
    setPersonBusy(true);
    const { error } = await supabase.rpc('update_my_profile', {
      p_profile: {
        full_name: person.fullName.trim(),
        photo: person.photo,
        cpf: person.cpf,
        phone: person.phone.trim(),
        email: person.email.trim(),
        cep: person.cep.trim(),
        address: person.address.trim(),
        number: person.number.trim(),
        district: person.district.trim(),
        city: person.city.trim(),
        state: person.state.trim().toUpperCase(),
      },
    });
    if (error) {
      setPersonBusy(false);
      return setPersonError(friendlyError(error));
    }
    await refreshProfile();
    await reload();
    setPersonBusy(false);
    setPersonNotice('Seus dados foram salvos.');
  }

  async function saveCompany(e: FormEvent) {
    e.preventDefault();
    if (!company) return;
    setCompanyNotice('');
    if (!company.legal_name.trim()) return setCompanyError('Informe a razão social.');
    if (company.cnpj && onlyDigits(company.cnpj).length !== DOCUMENT_INFO.cnpj.digits) return setCompanyError('Informe o CNPJ completo.');
    if (company.email.trim() && !/^\S+@\S+\.\S+$/.test(company.email.trim())) return setCompanyError('Informe um e-mail válido.');
    setCompanyError('');
    setCompanyBusy(true);
    const payload: CompanyForm = {};
    for (const key of companyKeys) payload[key] = key === 'state' ? company[key].trim().toUpperCase() : company[key].trim();
    const { error } = await supabase.rpc('update_company', { p_company: payload });
    if (error) {
      setCompanyBusy(false);
      return setCompanyError(friendlyError(error));
    }
    await reload();
    setCompanyBusy(false);
    setCompanyNotice('Dados da empresa salvos. O rodapé dos documentos já usa os novos dados.');
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-petrol">
      <main className="mx-auto max-w-md space-y-6 px-5 pb-16 pt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight text-white">Editar dados</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 ring-1 ring-petrol-line hover:bg-petrol-soft"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={savePerson} className={cardClass}>
          <h3 className="font-semibold text-white">Meus dados</h3>
          <TextField id="perfil-nome" label="Nome completo *" value={person.fullName} onChange={setP('fullName')} />
          <PhotoField name={person.fullName} value={person.photo} onChange={setP('photo')} />
          <TextField
            id="perfil-cpf"
            label="CPF"
            value={person.cpf}
            onChange={(v) => setPerson((prev) => ({ ...prev, cpf: maskDocument('cpf', v) }))}
            inputMode="numeric"
            maxLength={DOCUMENT_INFO.cpf.pattern.length}
            placeholder={DOCUMENT_INFO.cpf.placeholder}
          />
          <TextField id="perfil-tel" label="Telefone" value={person.phone} onChange={setP('phone')} type="tel" />
          <TextField id="perfil-email" label="E-mail" value={person.email} onChange={setP('email')} type="email" inputMode="email" />
          <TextField id="perfil-cep" label="CEP" value={person.cep} onChange={setP('cep')} inputMode="numeric" />
          <TextField id="perfil-end" label="Endereço" value={person.address} onChange={setP('address')} />
          <div className="grid grid-cols-2 gap-4">
            <TextField id="perfil-num" label="Número" value={person.number} onChange={setP('number')} />
            <TextField id="perfil-bairro" label="Bairro" value={person.district} onChange={setP('district')} />
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-4">
            <TextField id="perfil-cidade" label="Cidade" value={person.city} onChange={setP('city')} />
            <TextField id="perfil-uf" label="UF" value={person.state} onChange={setP('state')} maxLength={2} />
          </div>
          <p className="text-xs text-slate-400">O usuário e a senha não mudam por esta tela.</p>
          {personNotice && <p className={okClass}>{personNotice}</p>}
          {personError && <p className={errorClass}>{personError}</p>}
          <button type="submit" disabled={personBusy} className={`${primaryButtonClass} disabled:opacity-60`}>
            {personBusy ? 'Salvando...' : 'Salvar meus dados'}
          </button>
        </form>

        {isAdmin && company && isFirst && (
          <form onSubmit={saveCompany} className={cardClass}>
            <h3 className="font-semibold text-white">Dados da empresa</h3>
            <p className="text-xs text-slate-400">Nome fantasia, endereço e telefone aparecem no rodapé da impressão e do PDF.</p>
            <TextField id="emp-razao" label="Razão social *" value={company.legal_name} onChange={setC('legal_name')} />
            <TextField id="emp-fantasia" label="Nome fantasia" value={company.trade_name} onChange={setC('trade_name')} />
            <TextField
              id="emp-cnpj"
              label="CNPJ"
              value={company.cnpj}
              onChange={(v) => setC('cnpj')(maskDocument('cnpj', v))}
              inputMode="numeric"
              maxLength={DOCUMENT_INFO.cnpj.pattern.length}
              placeholder={DOCUMENT_INFO.cnpj.placeholder}
            />
            <TextField id="emp-ie" label="Inscrição estadual" value={company.state_reg} onChange={setC('state_reg')} />
            <TextField id="emp-resp" label="Responsável" value={company.contact} onChange={setC('contact')} />
            <TextField id="emp-tel" label="Telefone" value={company.phone} onChange={setC('phone')} type="tel" />
            <TextField id="emp-email" label="E-mail" value={company.email} onChange={setC('email')} type="email" inputMode="email" />
            <TextField id="emp-cep" label="CEP" value={company.cep} onChange={setC('cep')} inputMode="numeric" />
            <TextField id="emp-end" label="Endereço" value={company.address} onChange={setC('address')} />
            <div className="grid grid-cols-2 gap-4">
              <TextField id="emp-num" label="Número" value={company.number} onChange={setC('number')} />
              <TextField id="emp-bairro" label="Bairro" value={company.district} onChange={setC('district')} />
            </div>
            <div className="grid grid-cols-[1fr_6rem] gap-4">
              <TextField id="emp-cidade" label="Cidade" value={company.city} onChange={setC('city')} />
              <TextField id="emp-uf" label="UF" value={company.state} onChange={setC('state')} maxLength={2} />
            </div>
            {companyNotice && <p className={okClass}>{companyNotice}</p>}
            {companyError && <p className={errorClass}>{companyError}</p>}
            <button type="submit" disabled={companyBusy} className={`${primaryButtonClass} disabled:opacity-60`}>
              {companyBusy ? 'Salvando...' : 'Salvar dados da empresa'}
            </button>
          </form>
        )}

        {isAdmin && !isFirst && (
          <p className="rounded-xl bg-petrol-card px-4 py-3 text-sm text-slate-300 ring-1 ring-petrol-line">
            Os dados da empresa (nome, endereço e telefone do rodapé) são os do primeiro administrador. Só ele altera.
          </p>
        )}

        <button type="button" onClick={onClose} className={`${secondaryButtonClass} w-full`}>
          Fechar
        </button>
      </main>
    </div>
  );
}

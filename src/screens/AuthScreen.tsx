import { useEffect, useState, type FormEvent } from 'react';
import { Check, Fingerprint, ShieldCheck, UserRound, Wrench } from 'lucide-react';
import { useAuth } from '@/data/auth';
import type { CompanyInput } from '@/data/types';
import { DOCUMENT_INFO, maskDocument, onlyDigits } from '@/lib/masks';
import { USERNAME_PATTERN } from '@/lib/supabase';
import Avatar from '@/components/Avatar';
import FingerprintField from '@/components/FingerprintField';
import PageHeader from '@/components/PageHeader';
import PhotoField from '@/components/PhotoField';
import TextField from '@/components/TextField';
import { errorClass, primaryButtonClass } from '@/components/formStyles';
import masterCleanLogo from '@/assets/masterclean-logo.png';

type Mode = 'inicio' | 'cadastro' | 'entrar';
type RegisterRole = 'admin' | 'vendedor' | null;

const cardClass = 'space-y-5 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line';
const USERNAME_ERROR = 'O usuário precisa ter de 3 a 30 letras, números, ponto, hífen ou sublinhado, sem espaços.';

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('inicio');

  return (
    <div className="min-h-screen bg-petrol">
      <main className="mx-auto max-w-md px-5 py-8">
        {mode === 'inicio' && <Welcome onChoose={setMode} />}
        {mode === 'cadastro' && <Register onBack={() => setMode('inicio')} />}
        {mode === 'entrar' && <LoginForm onBack={() => setMode('inicio')} />}
      </main>
    </div>
  );
}

function Welcome({ onChoose }: { onChoose: (mode: Mode) => void }) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center text-center">
      <div className="flex flex-1 flex-col items-center justify-center gap-10">
        <div className="space-y-4">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-accent text-black shadow-lg shadow-accent/25">
            <Wrench className="h-10 w-10" strokeWidth={2.4} />
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-white">ReparoMaster</h1>
          <p className="text-sm text-slate-300">Controle de clientes, produtos e manutenções.</p>
        </div>
        <div className="-mx-2 w-full space-y-3">
          <button type="button" onClick={() => onChoose('cadastro')} className={primaryButtonClass.replace('text-accent-ink', 'text-black')}>
            Cadastre
          </button>
          <button
            type="button"
            onClick={() => onChoose('entrar')}
            className="flex min-h-14 w-full items-center justify-center rounded-2xl border border-blue-400/70 bg-transparent text-base font-bold text-white transition-colors duration-200 hover:bg-petrol-soft active:scale-[0.98]"
          >
            Entre
          </button>
        </div>
      </div>
      <img src={masterCleanLogo} alt="MasterClean" className="mb-6 mt-10 w-[92%] max-w-sm select-none" draggable={false} />
    </div>
  );
}

// Primeiro passo do cadastro: Administrador ou Técnico
function Register({ onBack }: { onBack: () => void }) {
  const [role, setRole] = useState<RegisterRole>(null);

  if (role === 'admin') return <RegisterAdminGate onBack={() => setRole(null)} />;
  if (role === 'vendedor') return <RegisterVendor onBack={() => setRole(null)} />;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Novo cadastro" title="Cadastre" onBack={onBack} />
      <p className="text-sm text-slate-300">Como você vai usar o app?</p>
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setRole('admin')}
          className="flex w-full items-center gap-4 rounded-2xl bg-petrol-card p-5 text-left ring-1 ring-petrol-line transition-colors duration-200 hover:bg-petrol-soft active:scale-[0.99]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-petrol text-accent ring-1 ring-petrol-line">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-white">Administrador</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setRole('vendedor')}
          className="flex w-full items-center gap-4 rounded-2xl bg-petrol-card p-5 text-left ring-1 ring-petrol-line transition-colors duration-200 hover:bg-petrol-soft active:scale-[0.99]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-petrol text-accent ring-1 ring-petrol-line">
            <UserRound className="h-6 w-6" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-white">Técnico</span>
          </span>
        </button>
      </div>
    </div>
  );
}

// Administrador: o primeiro cria a empresa; os seguintes entram na empresa que já existe (com o código de convite)
function RegisterAdminGate({ onBack }: { onBack: () => void }) {
  const { companyExists } = useAuth();
  const [exists, setExists] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    companyExists().then((found) => {
      if (active) setExists(found);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (exists === null) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Cadastro" title="Administrador" onBack={onBack} />
        <p className="py-10 text-center text-sm text-slate-400">Carregando...</p>
      </div>
    );
  }
  if (exists) return <RegisterVendor onBack={onBack} asAdmin />;
  return <RegisterAdmin onBack={onBack} />;
}

const emptyCompany: CompanyInput = {
  legalName: '',
  tradeName: '',
  cnpj: '',
  stateReg: '',
  contact: '',
  phone: '',
  email: '',
  cep: '',
  address: '',
  number: '',
  district: '',
  city: '',
  state: '',
};

function RegisterAdmin({ onBack }: { onBack: () => void }) {
  const { registerAdmin } = useAuth();
  const [form, setForm] = useState<CompanyInput>(emptyCompany);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [photo, setPhoto] = useState('');
  const [fingerprintDone, setFingerprintDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key: keyof CompanyInput) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.legalName.trim()) return setError('Informe a razão social.');
    if (!USERNAME_PATTERN.test(username.trim().toLowerCase())) return setError(USERNAME_ERROR);
    if (password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.');
    if (password !== confirm) return setError('As senhas não são iguais.');
    if (onlyDigits(form.cnpj).length !== DOCUMENT_INFO.cnpj.digits) return setError('Informe o CNPJ completo.');
    if (!form.contact.trim()) return setError('Informe o nome do responsável.');
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError('Informe um e-mail válido.');

    setError('');
    setBusy(true);
    const company: CompanyInput = {
      legalName: form.legalName.trim(),
      tradeName: form.tradeName.trim(),
      cnpj: form.cnpj,
      stateReg: form.stateReg.trim(),
      contact: form.contact.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      cep: form.cep.trim(),
      address: form.address.trim(),
      number: form.number.trim(),
      district: form.district.trim(),
      city: form.city.trim(),
      state: form.state.trim().toUpperCase(),
    };
    const result = await registerAdmin(
      company,
      {
        username: username.trim(),
        fullName: company.contact,
        photo,
        cpf: '',
        phone: company.phone,
        email: company.email,
        cep: company.cep,
        address: company.address,
        number: company.number,
        district: company.district,
        city: company.city,
        state: company.state,
      },
      password,
      fingerprintDone,
    );
    setBusy(false);
    if (result) setError(result);
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Cadastro" title="Administrador" onBack={onBack} />
      <form onSubmit={handleSubmit} className={cardClass}>
        <TextField id="adm-razao" label="Razão social *" value={form.legalName} onChange={set('legalName')} />
        <TextField id="adm-fantasia" label="Nome fantasia" value={form.tradeName} onChange={set('tradeName')} />
        <TextField id="adm-usuario" label="Usuário *" value={username} onChange={setUsername} placeholder="Ex.: maria.silva" />
        <TextField id="adm-senha" label="Senha * (mínimo 6 caracteres)" value={password} onChange={setPassword} type="password" />
        <TextField id="adm-senha2" label="Repita a senha *" value={confirm} onChange={setConfirm} type="password" />
        <PhotoField name={form.contact} value={photo} onChange={setPhoto} />
        <FingerprintField done={fingerprintDone} onDone={() => setFingerprintDone(true)} />

        <TextField
          id="adm-cnpj"
          label="CNPJ *"
          value={form.cnpj}
          onChange={(v) => setForm((prev) => ({ ...prev, cnpj: maskDocument('cnpj', v) }))}
          inputMode="numeric"
          maxLength={DOCUMENT_INFO.cnpj.pattern.length}
          placeholder={DOCUMENT_INFO.cnpj.placeholder}
        />
        <TextField id="adm-ie" label="Inscrição estadual" value={form.stateReg} onChange={set('stateReg')} />
        <TextField id="adm-resp" label="Responsável *" value={form.contact} onChange={set('contact')} />
        <TextField id="adm-tel" label="Telefone" value={form.phone} onChange={set('phone')} type="tel" placeholder="(37) 3200-0000" />
        <TextField id="adm-email" label="E-mail" value={form.email} onChange={set('email')} type="email" inputMode="email" />
        <TextField id="adm-cep" label="CEP" value={form.cep} onChange={set('cep')} inputMode="numeric" placeholder="35500-000" />
        <TextField id="adm-end" label="Endereço" value={form.address} onChange={set('address')} />
        <div className="grid grid-cols-2 gap-4">
          <TextField id="adm-num" label="Número" value={form.number} onChange={set('number')} />
          <TextField id="adm-bairro" label="Bairro" value={form.district} onChange={set('district')} />
        </div>
        <div className="grid grid-cols-[1fr_6rem] gap-4">
          <TextField id="adm-cidade" label="Cidade" value={form.city} onChange={set('city')} />
          <TextField id="adm-uf" label="UF" value={form.state} onChange={set('state')} maxLength={2} placeholder="MG" />
        </div>
        {error && <p className={errorClass}>{error}</p>}
        <button type="submit" disabled={busy} className={`${primaryButtonClass} disabled:opacity-60`}>
          {busy ? 'Salvando...' : 'Cadastrar e entrar'}
        </button>
      </form>
    </div>
  );
}

function RegisterVendor({ onBack, asAdmin = false }: { onBack: () => void; asAdmin?: boolean }) {
  const { registerVendor, registerAdminJoin } = useAuth();
  const [code, setCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [photo, setPhoto] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fingerprintDone, setFingerprintDone] = useState(false);
  const [cpf, setCpf] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [cep, setCep] = useState('');
  const [address, setAddress] = useState('');
  const [number, setNumber] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (code.trim().length < 6) return setError(asAdmin ? 'Informe o código de convite (aba Equipe de um administrador).' : 'Informe o código de convite que o administrador passou.');
    if (!fullName.trim()) return setError('Informe o nome completo.');
    if (!USERNAME_PATTERN.test(username.trim().toLowerCase())) return setError(USERNAME_ERROR);
    if (password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.');
    if (password !== confirm) return setError('As senhas não são iguais.');
    if (onlyDigits(cpf).length !== DOCUMENT_INFO.cpf.digits) return setError('Informe o CPF completo.');
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Informe um e-mail válido.');

    setError('');
    setBusy(true);
    const register = asAdmin ? registerAdminJoin : registerVendor;
    const result = await register(
      code.trim().toUpperCase(),
      {
        username: username.trim(),
        fullName: fullName.trim(),
        photo,
        cpf,
        phone: phone.trim(),
        email: email.trim(),
        cep: cep.trim(),
        address: address.trim(),
        number: number.trim(),
        district: district.trim(),
        city: city.trim(),
        state: state.trim().toUpperCase(),
      },
      password,
      fingerprintDone,
    );
    setBusy(false);
    if (result) setError(result);
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Cadastro" title={asAdmin ? 'Administrador' : 'Técnico'} onBack={onBack} />
      <form onSubmit={handleSubmit} className={cardClass}>
        <TextField id="ven-codigo" label="Código de convite *" value={code} onChange={(v) => setCode(v.toUpperCase())} placeholder={asAdmin ? 'Código da aba Equipe' : 'Passado pelo administrador'} maxLength={12} />
        <TextField id="ven-nome" label="Nome completo *" value={fullName} onChange={setFullName} />
        <PhotoField name={fullName} value={photo} onChange={setPhoto} />
        <TextField id="ven-usuario" label="Usuário *" value={username} onChange={setUsername} placeholder="Ex.: joao.souza" />
        <TextField id="ven-senha" label="Senha * (mínimo 6 caracteres)" value={password} onChange={setPassword} type="password" />
        <TextField id="ven-senha2" label="Repita a senha *" value={confirm} onChange={setConfirm} type="password" />
        <FingerprintField done={fingerprintDone} onDone={() => setFingerprintDone(true)} />

        <TextField
          id="ven-cpf"
          label="CPF *"
          value={cpf}
          onChange={(v) => setCpf(maskDocument('cpf', v))}
          inputMode="numeric"
          maxLength={DOCUMENT_INFO.cpf.pattern.length}
          placeholder={DOCUMENT_INFO.cpf.placeholder}
        />
        <TextField id="ven-tel" label="Telefone" value={phone} onChange={setPhone} type="tel" placeholder="(37) 99999-0000" />
        <TextField id="ven-email" label="E-mail" value={email} onChange={setEmail} type="email" inputMode="email" />
        <TextField id="ven-cep" label="CEP" value={cep} onChange={setCep} inputMode="numeric" placeholder="35500-000" />
        <TextField id="ven-end" label="Endereço" value={address} onChange={setAddress} />
        <div className="grid grid-cols-2 gap-4">
          <TextField id="ven-num" label="Número" value={number} onChange={setNumber} />
          <TextField id="ven-bairro" label="Bairro" value={district} onChange={setDistrict} />
        </div>
        <div className="grid grid-cols-[1fr_6rem] gap-4">
          <TextField id="ven-cidade" label="Cidade" value={city} onChange={setCity} />
          <TextField id="ven-uf" label="UF" value={state} onChange={setState} maxLength={2} placeholder="MG" />
        </div>
        {error && <p className={errorClass}>{error}</p>}
        <button type="submit" disabled={busy} className={`${primaryButtonClass} disabled:opacity-60`}>
          {busy ? 'Salvando...' : 'Cadastrar e entrar'}
        </button>
      </form>
    </div>
  );
}

function LoginForm({ onBack }: { onBack: () => void }) {
  const { login, profile, hasSavedLogin, biometricSupported, confirmBiometric, loginVerified, signOutCompletely } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fingerprintOk, setFingerprintOk] = useState(false);
  const [fingerprintBusy, setFingerprintBusy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const showFingerprint = biometricSupported && hasSavedLogin;

  async function handleFingerprint() {
    setError('');
    setFingerprintBusy(true);
    const result = await confirmBiometric();
    setFingerprintBusy(false);
    if (result) setError(result);
    else setFingerprintOk(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    // Digital confirmada: entra direto. Senão, confere usuário e senha.
    if (fingerprintOk) {
      loginVerified();
      return;
    }
    if (!username.trim() || !password) {
      setError(showFingerprint ? 'Coloque a digital ou informe usuário e senha.' : 'Informe o usuário e a senha.');
      return;
    }
    setBusy(true);
    const result = await login(username, password);
    setBusy(false);
    if (result) setError(result);
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Acesso" title="Entre" onBack={onBack} />
      <form onSubmit={handleSubmit} className={cardClass}>
        {showFingerprint && profile && (
          <>
            <div className="flex items-center gap-3">
              <Avatar name={profile.fullName} photo={profile.photo} size={48} />
              <div className="min-w-0">
                <p className="truncate font-semibold text-white">{profile.fullName}</p>
                <button type="button" onClick={() => void signOutCompletely()} className="text-xs font-semibold text-accent">
                  Entrar com outra conta
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleFingerprint}
              disabled={fingerprintBusy || fingerprintOk}
              className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-xl text-base font-semibold ring-1 transition-colors duration-200 ${
                fingerprintOk
                  ? 'bg-green-500/15 text-green-200 ring-green-500/40'
                  : 'bg-petrol text-slate-100 ring-petrol-line hover:bg-petrol-soft'
              }`}
            >
              {fingerprintOk ? <Check className="h-5 w-5" /> : <Fingerprint className="h-6 w-6 text-accent" />}
              {fingerprintOk ? 'Digital confirmada' : fingerprintBusy ? 'Aguardando a digital...' : 'Colocar digital'}
            </button>
            <p className="text-center text-xs text-slate-500">ou use usuário e senha</p>
          </>
        )}
        <TextField id="login-usuario" label="Usuário" value={username} onChange={setUsername} />
        <TextField id="login-senha" label="Senha" value={password} onChange={setPassword} type="password" />
        {error && <p className={errorClass}>{error}</p>}
        <button type="submit" disabled={busy} className={`${primaryButtonClass} disabled:opacity-60`}>
          {busy ? 'Entrando...' : 'Entre'}
        </button>
      </form>
    </div>
  );
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CompanyInput, PersonInput, Profile, Role } from '@/data/types';
import { askBiometric, biometricAvailable } from '@/lib/biometric';
import { friendlyError, isSupabaseConfigured, supabase, USERNAME_PATTERN, usernameToEmail } from '@/lib/supabase';

// 'loading' = conferindo se já existe login salvo; 'out' = precisa entrar;
// 'locked' = login salvo, mas a digital é exigida; 'in' = dentro do app
export type AuthStatus = 'loading' | 'out' | 'locked' | 'in';

interface AuthState {
  configured: boolean;
  status: AuthStatus;
  loggedIn: boolean;
  profile: Profile | null;
  isAdmin: boolean;
  registerAdmin: (company: CompanyInput, person: PersonInput, password: string, withFingerprint: boolean) => Promise<string | null>;
  registerVendor: (code: string, person: PersonInput, password: string, withFingerprint: boolean) => Promise<string | null>;
  registerAdminJoin: (code: string, person: PersonInput, password: string, withFingerprint: boolean) => Promise<string | null>; // novo administrador na empresa que já existe
  companyExists: () => Promise<boolean>; // já existe a empresa cadastrada?
  refreshProfile: () => Promise<void>; // busca de novo os dados do usuário logado
  login: (username: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>; // com a digital ativada só bloqueia o app; sem ela, sai da conta
  signOutCompletely: () => Promise<void>; // sai da conta e esquece o login deste aparelho
  biometricSupported: boolean; // true só no app Android com digital cadastrada no celular
  biometricEnabled: boolean; // este usuário ativou a digital neste aparelho
  hasSavedLogin: boolean; // existe um login salvo que a digital pode liberar
  enableBiometric: () => Promise<string | null>;
  disableBiometric: () => void;
  confirmBiometric: () => Promise<string | null>; // pede a digital, sem entrar ainda
  loginVerified: () => void; // entra no app (usar depois da digital confirmada)
}

const biometricKey = (userId: string) => `reparomaster:digital:${userId}`;

function readBiometricFlag(userId: string): boolean {
  try {
    return window.localStorage.getItem(biometricKey(userId)) === '1';
  } catch {
    return false;
  }
}

function writeBiometricFlag(userId: string, value: boolean): boolean {
  try {
    if (value) window.localStorage.setItem(biometricKey(userId), '1');
    else window.localStorage.removeItem(biometricKey(userId));
    return true;
  } catch {
    return false;
  }
}

interface ProfileRow {
  id: string;
  company_id: string;
  role: Role;
  username: string;
  full_name: string;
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

// eslint-disable-next-line react-refresh/only-export-components
export function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    companyId: row.company_id,
    role: row.role,
    username: row.username,
    fullName: row.full_name,
    photo: row.photo ?? '',
    cpf: row.cpf ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    cep: row.cep ?? '',
    address: row.address ?? '',
    number: row.number ?? '',
    district: row.district ?? '',
    city: row.city ?? '',
    state: row.state ?? '',
  };
}

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  return data ? toProfile(data as ProfileRow) : null;
}

const personRow = (person: PersonInput) => ({
  username: person.username.trim().toLowerCase(),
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
});

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(isSupabaseConfigured ? 'loading' : 'out');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);

  useEffect(() => {
    let active = true;
    biometricAvailable().then((ok) => {
      if (active) setBiometricSupported(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  // Ao abrir o app: se já existe um login salvo, usa ele (pedindo a digital, se estiver ativada)
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;

    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        if (active) setStatus('out');
        return;
      }
      const found = await fetchProfile(user.id);
      if (!active) return;
      if (!found) {
        setStatus('out');
        return;
      }
      const enabled = readBiometricFlag(found.id);
      setProfile(found);
      setBiometricEnabled(enabled);
      setStatus(enabled ? 'locked' : 'in');
    })().catch(() => {
      if (active) setStatus('out');
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setBiometricEnabled(false);
        setStatus('out');
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const finishLogin = useCallback((found: Profile, enabled: boolean) => {
    setProfile(found);
    setBiometricEnabled(enabled);
    setStatus('in');
  }, []);

  // Cria o login no Supabase. Se o login já existia mas ficou sem cadastro (cadastro interrompido),
  // aproveita ele em vez de dar erro.
  async function createLogin(username: string, password: string): Promise<{ error: string | null }> {
    const email = usernameToEmail(username);
    const signUp = await supabase.auth.signUp({ email, password });
    if (!signUp.error && signUp.data.session) return { error: null };

    if (!signUp.error && !signUp.data.session) {
      return {
        error:
          'O Supabase está pedindo confirmação de e-mail. No painel do Supabase, desligue "Confirm email" em Authentication > Providers > Email.',
      };
    }

    if (/already|registered|exists/i.test(signUp.error?.message ?? '')) {
      const signIn = await supabase.auth.signInWithPassword({ email, password });
      if (signIn.error || !signIn.data.user) return { error: 'Este usuário já existe. Escolha outro usuário.' };
      const existing = await fetchProfile(signIn.data.user.id);
      if (existing) {
        await supabase.auth.signOut();
        return { error: 'Este usuário já existe. Escolha outro usuário.' };
      }
      return { error: null };
    }
    return { error: friendlyError(signUp.error) };
  }

  async function afterRegister(withFingerprint: boolean): Promise<string | null> {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return 'Não foi possível concluir o cadastro. Tente de novo.';
    const found = await fetchProfile(user.id);
    if (!found) return 'O cadastro não foi concluído. Tente de novo.';
    const saved = withFingerprint ? writeBiometricFlag(found.id, true) : false;
    finishLogin(found, saved);
    return null;
  }

  const registerAdmin: AuthState['registerAdmin'] = async (company, person, password, withFingerprint) => {
    if (!isSupabaseConfigured) return 'O app ainda não foi ligado ao Supabase.';
    const username = person.username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(username)) {
      return 'Usuário inválido. Use 3 a 30 letras, números, ponto, hífen ou sublinhado, sem espaços.';
    }
    const login = await createLogin(username, password);
    if (login.error) return login.error;

    const { error } = await supabase.rpc('register_admin', {
      p_company: {
        legal_name: company.legalName,
        trade_name: company.tradeName,
        cnpj: company.cnpj,
        state_reg: company.stateReg,
        contact: company.contact,
        phone: company.phone,
        email: company.email,
        cep: company.cep,
        address: company.address,
        number: company.number,
        district: company.district,
        city: company.city,
        state: company.state,
      },
      p_profile: personRow(person),
    });
    if (error) {
      await supabase.auth.signOut();
      return friendlyError(error);
    }
    return afterRegister(withFingerprint);
  };

  const registerVendor: AuthState['registerVendor'] = async (code, person, password, withFingerprint) => {
    if (!isSupabaseConfigured) return 'O app ainda não foi ligado ao Supabase.';
    const username = person.username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(username)) {
      return 'Usuário inválido. Use 3 a 30 letras, números, ponto, hífen ou sublinhado, sem espaços.';
    }
    // confere o código antes de criar o login, para não deixar login sem cadastro
    const check = await supabase.rpc('check_invite_code', { p_code: code });
    if (check.error) return friendlyError(check.error);
    if (!check.data) return 'Código de convite inválido. Peça o código ao administrador.';

    const login = await createLogin(username, password);
    if (login.error) return login.error;

    const { error } = await supabase.rpc('register_vendor', { p_code: code, p_profile: personRow(person) });
    if (error) {
      await supabase.auth.signOut();
      return friendlyError(error);
    }
    return afterRegister(withFingerprint);
  };

  // Novo administrador: entra na empresa que já existe (com o código de convite) e vê tudo, igual ao primeiro
  const registerAdminJoin: AuthState['registerAdminJoin'] = async (code, person, password, withFingerprint) => {
    if (!isSupabaseConfigured) return 'O app ainda não foi ligado ao Supabase.';
    const username = person.username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(username)) {
      return 'Usuário inválido. Use 3 a 30 letras, números, ponto, hífen ou sublinhado, sem espaços.';
    }
    const check = await supabase.rpc('check_invite_code', { p_code: code });
    if (check.error) return friendlyError(check.error);
    if (!check.data) return 'Código de convite inválido. Peça o código a outro administrador (aba Equipe).';

    const login = await createLogin(username, password);
    if (login.error) return login.error;

    const { error } = await supabase.rpc('register_admin_join', { p_code: code, p_profile: personRow(person) });
    if (error) {
      await supabase.auth.signOut();
      return friendlyError(error);
    }
    return afterRegister(withFingerprint);
  };

  const companyExists: AuthState['companyExists'] = async () => {
    if (!isSupabaseConfigured) return false;
    const { data, error } = await supabase.rpc('company_exists');
    if (error) return false;
    return data === true;
  };

  const refreshProfile = useCallback(async () => {
    if (!profile) return;
    const found = await fetchProfile(profile.id);
    if (found) setProfile(found);
  }, [profile]);

  const login: AuthState['login'] = async (username, password) => {
    if (!isSupabaseConfigured) return 'O app ainda não foi ligado ao Supabase.';
    const { data, error } = await supabase.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    });
    if (error || !data.user) {
      if (error && /failed to fetch|network/i.test(error.message)) return friendlyError(error);
      return 'Usuário ou senha incorretos.';
    }
    const found = await fetchProfile(data.user.id);
    if (!found) {
      await supabase.auth.signOut();
      return 'Cadastro incompleto. Toque em Cadastre e refaça com o mesmo usuário e senha.';
    }
    finishLogin(found, readBiometricFlag(found.id));
    return null;
  };

  const logout = async () => {
    if (profile && readBiometricFlag(profile.id)) {
      // mantém o login salvo no aparelho; a digital é exigida para voltar
      setStatus('locked');
      return;
    }
    await supabase.auth.signOut();
    setProfile(null);
    setStatus('out');
  };

  const signOutCompletely = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setBiometricEnabled(false);
    setStatus('out');
  };

  const enableBiometric = async (): Promise<string | null> => {
    if (!profile) return 'Entre no app primeiro.';
    if (!biometricSupported) return 'A digital só funciona no app Android, com digital cadastrada no celular.';
    const error = await askBiometric('Confirme sua digital para ativar');
    if (error) return error;
    if (!writeBiometricFlag(profile.id, true)) return 'Não foi possível salvar essa configuração neste aparelho.';
    setBiometricEnabled(true);
    return null;
  };

  const disableBiometric = () => {
    if (profile) writeBiometricFlag(profile.id, false);
    setBiometricEnabled(false);
  };

  const confirmBiometric = async (): Promise<string | null> => {
    if (!biometricSupported) return 'A digital só funciona no app Android, com digital cadastrada no celular.';
    return askBiometric('Coloque sua digital');
  };

  const loginVerified = () => {
    if (profile) setStatus('in');
  };

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        status,
        loggedIn: status === 'in',
        profile,
        isAdmin: profile?.role === 'admin',
        registerAdmin,
        registerVendor,
        registerAdminJoin,
        companyExists,
        refreshProfile,
        login,
        logout,
        signOutCompletely,
        biometricSupported,
        biometricEnabled,
        hasSavedLogin: status === 'locked' && profile !== null,
        enableBiometric,
        disableBiometric,
        confirmBiometric,
        loginVerified,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}

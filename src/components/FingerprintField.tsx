import { useState } from 'react';
import { Check, Fingerprint } from 'lucide-react';
import { errorClass } from '@/components/formStyles';
import { useAuth } from '@/data/auth';

interface FingerprintFieldProps {
  done: boolean;
  onDone: () => void;
}

// Botão "Cadastre sua digital" dos cadastros de administrador e vendedor
export default function FingerprintField({ done, onDone }: FingerprintFieldProps) {
  const { biometricSupported, confirmBiometric } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleClick() {
    setError('');
    setBusy(true);
    const result = await confirmBiometric();
    setBusy(false);
    if (result) setError(result);
    else onDone();
  }

  return (
    <div>
      <span className="block text-sm font-semibold text-slate-200">Digital</span>
      <button
        type="button"
        onClick={handleClick}
        disabled={!biometricSupported || busy || done}
        className={`mt-2 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl text-base font-semibold ring-1 transition-colors duration-200 disabled:cursor-not-allowed ${
          done
            ? 'bg-green-500/15 text-green-200 ring-green-500/40'
            : 'bg-petrol text-slate-100 ring-petrol-line hover:bg-petrol-soft disabled:opacity-60'
        }`}
      >
        {done ? <Check className="h-5 w-5" /> : <Fingerprint className="h-6 w-6 text-accent" />}
        {done ? 'Digital cadastrada' : busy ? 'Aguardando a digital...' : 'Cadastre sua digital'}
      </button>
      {!biometricSupported && (
        <p className="mt-2 text-xs text-slate-400">
          A digital só funciona no app Android (APK), com uma digital cadastrada no celular. Aqui você cadastra só com usuário e senha.
        </p>
      )}
      {error && <p className={`${errorClass} mt-2`}>{error}</p>}
    </div>
  );
}

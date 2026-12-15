import { Capacitor } from '@capacitor/core';
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';

// A digital só existe dentro do app Android (APK). No navegador devolve sempre "indisponível".
export async function biometricAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const info = await BiometricAuth.checkBiometry();
    return info.isAvailable;
  } catch {
    return false;
  }
}

// Abre a janela de digital do Android. Devolve null se deu certo, ou a mensagem de erro.
export async function askBiometric(reason: string): Promise<string | null> {
  try {
    await BiometricAuth.authenticate({
      reason,
      cancelTitle: 'Cancelar',
      allowDeviceCredential: false,
      androidTitle: 'ReparoMaster',
      androidSubtitle: reason,
    });
    return null;
  } catch {
    return 'Não foi possível confirmar a digital. Tente de novo.';
  }
}

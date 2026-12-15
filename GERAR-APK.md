# Gerar o APK do ReparoMaster

Precisa de: Node.js e Android Studio instalados no computador.

**Antes de tudo:** crie o arquivo `.env` (veja `SUPABASE.md`). Ele é lido na hora do `npm run apk:sync`;
sem ele o APK abre só com o aviso "Falta ligar o Supabase".

1. Na pasta `project`, instale o projeto e os pacotes do app Android:

       npm install
       npm install @capacitor/core @capacitor/android @aparajita/capacitor-biometric-auth
       npm install -D @capacitor/cli

2. Crie a pasta do Android (só na primeira vez):

       npx cap add android

3. Gere o site e copie para o Android (repita a cada alteração no código):

       npm run apk:sync

4. Abra no Android Studio:

       npm run apk:abrir

5. No Android Studio: espere o Gradle terminar e vá em
   Build > Build Bundle(s) / APK(s) > Build APK(s).
   O arquivo fica em `android/app/build/outputs/apk/debug/app-debug.apk`.
   Copie para o celular e instale (libere "instalar apps desconhecidos").

## Testar a digital
- O celular precisa ter digital cadastrada nas configurações do Android.
- Abra o app, toque em Cadastre, escolha Administrador ou Vendedor, preencha e toque em "Cadastre sua digital".
- Feche e abra o app: toque em Entre e depois em "Colocar digital" (ou use usuário e senha).
- Depois, o ícone do perfil (foto no topo) tem o botão para ativar ou desativar a digital.
- A digital só funciona no APK. No navegador o botão fica desativado.
- "Sair" com a digital ativada só bloqueia o app. Para trocar de conta, na tela Entre toque em "Entrar com outra conta".

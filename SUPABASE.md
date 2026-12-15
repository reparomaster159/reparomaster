# Ligar o ReparoMaster ao Supabase

Com o Supabase, todos os usuários veem os mesmos clientes, produtos, estoque e manutenções,
em qualquer aparelho, na hora.

## 1. Criar o projeto (uma vez)
1. Entre em supabase.com, crie uma conta e um **New project** (plano gratuito serve para começar).
2. Anote a senha do banco que você escolher (não vai precisar dela no app).

## 2. Desligar a confirmação de e-mail
O login do app é por usuário, não por e-mail, então a confirmação precisa ficar desligada:

**Authentication > Sign In / Providers > Email > desligue "Confirm email" > Save**

## 3. Criar as tabelas
1. No Supabase: **SQL Editor > New query**.
2. Abra o arquivo `supabase/schema.sql` deste projeto, copie tudo, cole e clique em **Run**.
3. Deve aparecer "Success". Rode **só uma vez**. Se der erro no meio, apague o projeto e crie outro
   (ou me mande o erro).

## 4. Pegar a URL e a chave
Em **Project Settings > API**:
- **Project URL**
- **anon public** (chave pública)

**Nunca use nem compartilhe a chave `service_role`.**

## 5. Criar o arquivo `.env`
Na pasta `project`, copie `.env.example` para `.env` e preencha:

    VITE_SUPABASE_URL=https://xxxx.supabase.co
    VITE_SUPABASE_ANON_KEY=eyJ...

Pare o app (Ctrl+C) e rode `npm run dev` de novo. Para o APK, rode `npm run apk:sync` depois de criar o `.env`.

## 6. Primeiro uso
1. Toque em **Cadastre > Administrador** e preencha a empresa. O app entra já como administrador.
2. Na aba **Equipe** aparece o **código de convite**. Passe para cada vendedor.
3. O vendedor toca em **Cadastre > Vendedor**, digita o código e se cadastra.

## Regras
- Todos (administrador e vendedores) veem os mesmos dados e podem cadastrar e editar.
- **Só o administrador exclui** (clientes, produtos, manutenções e vendedores). O botão Excluir nem aparece
  para o vendedor, e o banco também bloqueia.
- Cada manutenção guarda quem registrou. A entrada e a baixa de estoque ficam no histórico (tabela `stock_movements`).
- Duas empresas diferentes no mesmo projeto não veem os dados uma da outra.

## Limites desta versão
- Fotos ficam dentro do banco (reduzidas). Com muitas manutenções com fotos, o ideal é migrar para o Storage do Supabase.
- A digital funciona como trava do aparelho: o app guarda o login e a digital libera o acesso. Ela não substitui a senha no servidor.

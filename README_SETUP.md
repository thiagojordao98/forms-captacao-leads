# 📋 Configuração: Google Apps Script + Google Sheets

Guia passo a passo para conectar o formulário da NutriVida ao Google Sheets.

---

## Visão Geral da Arquitetura

```
[Usuário preenche o form]
        │
        ▼  fetch POST (text/plain)
[script.js – frontend]
        │
        ▼  HTTPS
[Apps Script Web App – doPost()]
        │
        ▼  appendRow()
[Google Sheets – aba "Leads"]
```

---

## Passo 1 — Criar a Planilha

1. Acesse [sheets.new](https://sheets.new) para criar uma nova planilha.
2. Renomeie a aba padrão ("Página1") para **`Leads`** — clique duplo na aba inferior.
3. (Opcional) Deixe a linha 1 vazia; o script criará o cabeçalho automaticamente.

---

## Passo 2 — Abrir o Editor de Apps Script

1. No menu superior da planilha, clique em **Extensões → Apps Script**.
2. O editor abrirá em uma nova aba.

---

## Passo 3 — Colar o Código

1. No editor, **selecione tudo** (`Ctrl+A`) e **apague** (Delete).
2. Abra o arquivo `apps-script.gs` deste projeto.
3. Copie todo o conteúdo e cole no editor.
4. Clique em **💾 Salvar projeto** (`Ctrl+S`) e dê um nome, ex.: `NutriVida Form`.

### Funções do Apps Script

| Função | Descrição |
|---|---|
| `doPost(e)` | Ponto de entrada do Web App. Chama as demais funções em sequência. |
| `parsePostData(e)` | Decodifica o body do POST em um objeto JavaScript simples. |
| `validateRequiredFields(params, required)` | Lança erro se algum campo obrigatório estiver vazio. |
| `getOrCreateSheet(name)` | Localiza a aba "Leads"; se não existir, cria com cabeçalho formatado. |
| `buildRow(p)` | Monta o array `[data, nome, email, …]` a ser inserido na planilha. |
| `sanitize(value)` | Remove `= + - @` no início da string para evitar **CSV Injection**. |
| `jsonResponse(data)` | Retorna JSON com `Content-Type: application/json`. |
| `doGet()` | Health-check: confirma que o Web App está online. |
| `sendNotificationEmail(p)` *(opcional)* | Envia e-mail de notificação a cada novo lead. |

---

## Passo 4 — Deploy como Web App

1. Clique em **Implantar → Nova implantação**.
2. Clique na engrenagem ⚙️ e selecione **Aplicativo da Web**.
3. Configure:
   - **Execute como**: `Eu (seu e-mail)`
   - **Quem tem acesso**: **Qualquer pessoa** ← obrigatório
4. Clique em **Implantar** e depois em **Autorizar acesso**.
5. Na tela do Google, clique em **Avançado → Ir para NutriVida Form → Permitir**.
6. **Copie a URL** gerada (formato `https://script.google.com/macros/s/…/exec`).

> ⚠️ O aviso "não verificado" é esperado em scripts de conta pessoal. É seguro para uso interno.

---

## Passo 5 — Configurar a URL no script.js

Abra `script.js` e substitua:
```js
const APPS_SCRIPT_URL = 'COLE_AQUI_A_URL_DO_SEU_WEB_APP';
```
pela URL copiada. Exemplo:
```js
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby.../exec';
```

---

## Passo 6 — Testar

**Navegador:** Acesse a URL do Web App; deve retornar:
```json
{ "status": "online", "sheet": "Leads" }
```

**cURL:**
```bash
curl -L -X POST "SUA_URL_AQUI" \
  -H "Content-Type: text/plain;charset=utf-8" \
  --data "nome=Teste Silva&email=teste@email.com&telefone=(11)99999-9999&objetivo=Emagrecimento&datahora=11/03/2025 03:00"
```
Resposta esperada: `{"result":"success"}`

---

## Estrutura da Planilha (aba "Leads")

| Data/Hora | Nome | E-mail | Telefone | Idade | Objetivo | Mensagem | Origem (URL) |
|---|---|---|---|---|---|---|---|
| 11/03/2025 03:15 | Maria Silva | maria@… | (11) 9… | 35 | Emagrecimento | Tenho diabetes… | https://… |

---

## Atualizar o Código no Futuro

1. **Extensões → Apps Script → Implantar → Gerenciar implantações**.
2. Clique em ✏️ editar → **Nova versão** → **Implantar**.
3. A URL permanece a mesma.

---

## FAQ

**Por que `Content-Type: text/plain`?**  
`application/json` dispara preflight CORS (`OPTIONS`), que o Apps Script não responde. `text/plain` usa CORS simples e funciona sem configuração adicional.

**Limites do Apps Script (conta gratuita):**
- 6 min de execução por dia (total acumulado)
- 20.000 e-mails/dia (se usar `sendNotificationEmail`)
- Sem limite de linhas na planilha (até 10M de células no Sheets)

**Como proteger a URL?**  
Adicione um token secreto como campo oculto e valide no `doPost`:
```js
if (params.token !== 'MEU_TOKEN_SECRETO_123') {
  throw new Error('Acesso não autorizado.');
}
```

**Posso hospedar em domínio próprio?**  
Sim. Hospede os arquivos HTML/CSS/JS em qualquer servidor (Vercel, Netlify, cPanel) e o formulário continuará enviando para o Apps Script normalmente.

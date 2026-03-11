/**
 * ============================================================
 *  NutriVida – Google Apps Script (Web App)
 *  Recebe dados do formulário e salva no Google Sheets
 * ============================================================
 *
 *  INSTRUÇÕES DE USO:
 *  1. Abra sua planilha no Google Sheets.
 *  2. Vá em Extensões > Apps Script.
 *  3. Apague o código padrão e cole TODO este arquivo.
 *  4. Salve (Ctrl+S) e faça o deploy como Web App (veja README_SETUP.md).
 */

// ──────────────────────────────────────────────────────────────
// CONFIGURAÇÕES — ajuste conforme sua planilha
// ──────────────────────────────────────────────────────────────

/** Nome exato da aba onde os leads serão salvos */
const SHEET_NAME = 'Leads';

/**
 * Cabeçalhos das colunas na planilha.
 * A ORDEM AQUI deve coincidir com a ordem em que os dados chegam
 * (veja a função buildRow abaixo).
 */
const HEADERS = [
  'Data/Hora',
  'Nome',
  'E-mail',
  'Telefone',
  'Idade',
  'Objetivo',
  'Mensagem',
  'Origem (URL)',
];

// ──────────────────────────────────────────────────────────────
// doPost — ponto de entrada do Web App
// ──────────────────────────────────────────────────────────────

/**
 * Chamado automaticamente toda vez que o formulário fizer POST.
 * @param {GoogleAppsScript.Events.DoPost} e - evento do Apps Script
 * @returns {GoogleAppsScript.Content.TextOutput} JSON de resposta
 */
function doPost(e) {
  try {
    // 1. Analisa o body
    const params = parsePostData(e);

    // 2. 🛡️ Proteção anti-bot (honeypot + timing)
    checkAntiBot(params);

    // 3. Valida campos obrigatórios
    validateRequiredFields(params, ['nome', 'email', 'telefone', 'objetivo']);

    // 4. Garante que a aba existe e possui cabeçalho
    const sheet = getOrCreateSheet(SHEET_NAME);

    // 5. Monta a linha de dados
    const row = buildRow(params);

    // 6. Insere na planilha
    sheet.appendRow(row);

    // 7. (Opcional) E-mail de notificação
    // sendNotificationEmail(params);

    return jsonResponse({ result: 'success' });

  } catch (err) {
    console.error('doPost error:', err.message);
    return jsonResponse({ result: 'error', message: err.message });
  }
}

// ──────────────────────────────────────────────────────────────
// doGet — rota de health-check (opcional, útil para testes)
// ──────────────────────────────────────────────────────────────

/**
 * Acesse a URL do Web App no navegador para testar se está ativo.
 */
function doGet() {
  return jsonResponse({ status: 'online', sheet: SHEET_NAME });
}

// ──────────────────────────────────────────────────────────────
// Funções auxiliares
// ──────────────────────────────────────────────────────────────

/**
 * Extrai os parâmetros enviados via POST.
 * Suporta tanto `postData.contents` (text/plain) quanto `parameter` (form-encoded).
 * NOTA: URLSearchParams NÃO existe no runtime do Apps Script — parse manual aqui.
 */
function parsePostData(e) {
  if (e.postData && e.postData.contents) {
    const raw    = e.postData.contents.replace(/\+/g, ' ');
    const result = {};
    raw.split('&').forEach(function (pair) {
      const idx = pair.indexOf('=');
      if (idx === -1) return;
      const key   = decodeURIComponent(pair.slice(0, idx));
      const value = decodeURIComponent(pair.slice(idx + 1));
      result[key] = value;
    });
    return result;
  }
  return e.parameter || {};
}

/**
 * Verifica se os campos obrigatórios estão presentes e preenchidos.
 * @param {Object} params
 * @param {string[]} required
 */
function validateRequiredFields(params, required) {
  for (const field of required) {
    if (!params[field] || params[field].trim() === '') {
      throw new Error(`Campo obrigatório ausente: ${field}`);
    }
  }
}

/**
 * Verifica sinais de bot:
 *   - Honeypot: campo _hp preenchido → bot
 *   - Timing  : _t ausente ou envio em menos de 3 s → bot/script
 * @param {Object} params
 */
function checkAntiBot(params) {
  // 1. Honeypot — qualquer valor indica bot
  if (params._hp && params._hp.trim() !== '') {
    throw new Error('Envio bloqueado (honeypot).');
  }

  // 2. Timing — o form deve ter sido exibido há pelo menos 3 segundos
  if (params._t) {
    const loadTime = parseInt(params._t, 10);
    const now      = Date.now();
    const elapsed  = (now - loadTime) / 1000;   // segundos
    if (!isNaN(loadTime) && elapsed < 3) {
      throw new Error('Envio bloqueado (muito rápido).');
    }
  }
}

/**
 * Retorna a aba com o nome indicado.
 * Se não existir, cria e insere o cabeçalho automaticamente.
 * @param {string} name
 * @returns {GoogleAppsScript.Spreadsheet.Sheet}
 */
function getOrCreateSheet(name) {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  let sheet   = ss.getSheetByName(name);

  if (!sheet) {
    sheet = ss.insertSheet(name);
    // Insere cabeçalho
    sheet.appendRow(HEADERS);
    // Formata cabeçalho
    const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setBackground('#14532d');
    headerRange.setFontColor('#ffffff');
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

/**
 * Monta o array de valores a serem inseridos como nova linha.
 * Sanitiza as entradas para evitar fórmulas maliciosas (CSV Injection).
 * @param {Object} p - parâmetros recebidos
 * @returns {Array}
 */
function buildRow(p) {
  return [
    p.datahora  ? sanitize(p.datahora)  : new Date(),  // Data/Hora
    sanitize(p.nome),                                   // Nome
    sanitize(p.email),                                  // E-mail
    sanitize(p.telefone),                               // Telefone
    sanitize(p.idade   || '—'),                         // Idade
    sanitize(p.objetivo),                               // Objetivo
    sanitize(p.mensagem || '—'),                        // Mensagem
    sanitize(p.origem  || '—'),                         // Origem
  ];
}

/**
 * Previne CSV Injection: remove = + - @ no início da string.
 * @param {string} value
 * @returns {string}
 */
function sanitize(value) {
  if (typeof value !== 'string') return String(value);
  return value.replace(/^[=+\-@\t\r]/, "'$&").trim();
}

/**
 * Cria uma resposta JSON com os headers corretos (CORS aberto).
 * @param {Object} data
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ──────────────────────────────────────────────────────────────
// (Opcional) Notificação por e-mail
// ──────────────────────────────────────────────────────────────

/**
 * Envia um e-mail de notificação para a equipe quando um novo lead chega.
 * Descomente a chamada em doPost() para ativar.
 * @param {Object} p - parâmetros do lead
 */
function sendNotificationEmail(p) {
  const destinatario = 'equipe@suaclinica.com.br';  // ← altere aqui
  const assunto = `[NutriVida] Novo lead: ${p.nome}`;
  const corpo = `
Novo lead recebido!\n
Nome:      ${p.nome}
E-mail:    ${p.email}
Telefone:  ${p.telefone}
Objetivo:  ${p.objetivo}
Mensagem:  ${p.mensagem || '—'}
Data/Hora: ${p.datahora}
Origem:    ${p.origem || '—'}
  `.trim();

  MailApp.sendEmail(destinatario, assunto, corpo);
}

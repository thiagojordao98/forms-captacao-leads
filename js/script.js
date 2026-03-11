/**
 * NutriVida – Lead Capture Form
 * Envia dados para Google Sheets via Apps Script Web App (doPost)
 *
 * CONFIGURAÇÃO:
 * 1. Crie um Web App no Google Apps Script (veja README_SETUP.md).
 * 2. Defina APP_SCRIPT_URL no arquivo .env da raiz do projeto.
 * 3. Execute: node scripts/generate-config.js  (gera js/config.js)
 * 4. Pronto — abra o index.html. Não commite js/config.js.
 */

// ⚙️  URL carregada de js/config.js (gerado pelo .env via scripts/generate-config.js)
const APPS_SCRIPT_URL = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.APPS_SCRIPT_URL)
  ? APP_CONFIG.APPS_SCRIPT_URL
  : '';

/* ─────────────────────────────────────────
   Elementos do DOM
───────────────────────────────────────── */
const form = document.getElementById('leadForm');
const formCard = document.getElementById('form-card');
const submitBtn = document.getElementById('submitBtn');
const successMessage = document.getElementById('successMessage');
const errorMessage = document.getElementById('errorMessage');
const errorText = document.getElementById('errorText');
const resetBtn = document.getElementById('resetBtn');
const retryBtn = document.getElementById('retryBtn');

/* ─────────────────────────────────────────
   Utilitários de validação
───────────────────────────────────────── */

/**
 * Exibe ou limpa a mensagem de erro de um campo.
 * @param {string} fieldId  - id do input/select/textarea
 * @param {string} errorId  - id do span de erro
 * @param {string} message  - mensagem de erro (vazio para limpar)
 */
function setFieldError(fieldId, errorId, message) {
  const field = document.getElementById(fieldId);
  const span = document.getElementById(errorId);
  if (!field || !span) return;

  if (message) {
    field.classList.add('is-error');
    field.classList.remove('is-valid');
    span.textContent = message;
  } else {
    field.classList.remove('is-error');
    if (fieldId !== 'lgpd') field.classList.add('is-valid');
    span.textContent = '';
  }
}

/** Valida e-mail com regex simples */
function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Valida telefone: aceita formatos com DDD entre 8 e 11 dígitos */
function isValidPhone(value) {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 11;
}

/**
 * Executa todas as validações e retorna true se tudo estiver OK.
 */
function validateForm() {
  let isValid = true;

  const nome = document.getElementById('nome').value.trim();
  const email = document.getElementById('email').value.trim();
  const telefone = document.getElementById('telefone').value.trim();
  const objetivo = document.getElementById('objetivo').value;
  const lgpd = document.getElementById('lgpd').checked;

  // Nome
  if (!nome || nome.length < 3) {
    setFieldError('nome', 'erro-nome', 'Informe seu nome completo.');
    isValid = false;
  } else {
    setFieldError('nome', 'erro-nome', '');
  }

  // E-mail
  if (!email) {
    setFieldError('email', 'erro-email', 'Informe seu e-mail.');
    isValid = false;
  } else if (!isValidEmail(email)) {
    setFieldError('email', 'erro-email', 'E-mail inválido.');
    isValid = false;
  } else {
    setFieldError('email', 'erro-email', '');
  }

  // Telefone
  if (!telefone) {
    setFieldError('telefone', 'erro-telefone', 'Informe seu telefone.');
    isValid = false;
  } else if (!isValidPhone(telefone)) {
    setFieldError('telefone', 'erro-telefone', 'Telefone inválido. Ex: (11) 99999-9999');
    isValid = false;
  } else {
    setFieldError('telefone', 'erro-telefone', '');
  }

  // Objetivo
  if (!objetivo) {
    setFieldError('objetivo', 'erro-objetivo', 'Selecione seu objetivo principal.');
    isValid = false;
  } else {
    setFieldError('objetivo', 'erro-objetivo', '');
  }

  // LGPD
  if (!lgpd) {
    const span = document.getElementById('erro-lgpd');
    if (span) span.textContent = 'Você precisa aceitar os termos para continuar.';
    isValid = false;
  } else {
    const span = document.getElementById('erro-lgpd');
    if (span) span.textContent = '';
  }

  return isValid;
}

/* ─────────────────────────────────────────
   Máscara de telefone
───────────────────────────────────────── */
document.getElementById('telefone').addEventListener('input', function () {
  let v = this.value.replace(/\D/g, '').slice(0, 11);
  if (v.length > 6) {
    v = v.replace(/^(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
  } else if (v.length > 2) {
    v = v.replace(/^(\d{2})(\d{0,5})/, '($1) $2');
  } else if (v.length > 0) {
    v = v.replace(/^(\d{0,2})/, '($1');
  }
  this.value = v;
});

/* ─────────────────────────────────────────
   Estado do botão / loading
───────────────────────────────────────── */
function setLoading(loading) {
  submitBtn.disabled = loading;
  if (loading) {
    submitBtn.classList.add('is-loading');
    submitBtn.querySelector('.btn-text').textContent = 'Enviando...';
  } else {
    submitBtn.classList.remove('is-loading');
    submitBtn.querySelector('.btn-text').textContent = 'Quero minha consulta gratuita 🚀';
  }
}

/* ─────────────────────────────────────────
   Mostrar / esconder seções
───────────────────────────────────────── */
function showSuccess() {
  form.hidden = true;
  document.querySelector('.form-header').hidden = true;
  successMessage.hidden = false;
}

function showError(message) {
  setLoading(false);
  errorText.textContent = message || 'Tente novamente ou nos contate diretamente.';
  form.hidden = true;
  document.querySelector('.form-header').hidden = true;
  errorMessage.hidden = false;
}

function resetFormView() {
  form.hidden = false;
  document.querySelector('.form-header').hidden = false;
  successMessage.hidden = true;
  errorMessage.hidden = true;
  form.reset();

  // Renova o timestamp para o próximo envio
  document.getElementById('formLoadTime').value = Date.now();

  // Limpa estados visuais dos campos
  document.querySelectorAll('.form-input').forEach(el => {
    el.classList.remove('is-error', 'is-valid');
  });
  document.querySelectorAll('.field-error').forEach(el => {
    el.textContent = '';
  });
}

/* ─────────────────────────────────────────
   Coleta de dados do formulário
───────────────────────────────────────── */
function collectFormData() {
  return {
    nome: document.getElementById('nome').value.trim(),
    email: document.getElementById('email').value.trim(),
    telefone: document.getElementById('telefone').value.trim(),
    idade: document.getElementById('idade').value.trim() || '—',
    objetivo: document.getElementById('objetivo').value,
    mensagem: document.getElementById('mensagem').value.trim() || '—',
    datahora: new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo'
    }).format(new Date()),
    origem: window.location.href,
    // 🛑 campos de proteção anti-bot
    _hp: document.getElementById('website').value,          // honeypot
    _t: document.getElementById('formLoadTime').value,      // timestamp de carga
  };
}

/* ─────────────────────────────────────────
   Envio ao Google Sheets via Apps Script
───────────────────────────────────────── */
async function sendToGoogleSheets(data) {
  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL === 'COLE_AQUI_A_URL_DO_SEU_WEB_APP') {
    throw new Error('A URL do Apps Script não foi configurada no arquivo script.js.');
  }

  // Converte para URLSearchParams para evitar CORS preflight (usa text/plain)
  const body = new URLSearchParams(data).toString();

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    body: body,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',   // necessário para seguir o redirect do Apps Script
  });

  if (!response.ok) {
    throw new Error(`Erro HTTP ${response.status}: ${response.statusText}`);
  }

  // O Apps Script retorna JSON: { "result": "success" } ou { "result": "error", "message": "..." }
  const json = await response.json();
  if (json.result !== 'success') {
    throw new Error(json.message || 'Resposta inesperada do servidor.');
  }
}

/* ─────────────────────────────────────────
   Handler principal (submit)
───────────────────────────────────────── */
form.addEventListener('submit', async function (e) {
  e.preventDefault();

  if (!validateForm()) {
    // Rola até o primeiro erro
    const firstError = document.querySelector('.is-error');
    if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  setLoading(true);

  try {
    const data = collectFormData();
    await sendToGoogleSheets(data);
    showSuccess();
  } catch (err) {
    console.error('[NutriVida Form] Erro ao enviar:', err);
    showError(err.message);
  }
});

/* ─────────────────────────────────────────
   Botões de reset / retry
───────────────────────────────────────── */
resetBtn.addEventListener('click', resetFormView);
retryBtn.addEventListener('click', () => {
  errorMessage.hidden = true;
  form.hidden = false;
  document.querySelector('.form-header').hidden = false;
  setLoading(false);
});

/* ─────────────────────────────────────────
   Validação inline (ao sair do campo)
───────────────────────────────────────── */
document.getElementById('nome').addEventListener('blur', function () {
  const v = this.value.trim();
  setFieldError('nome', 'erro-nome', v.length >= 3 ? '' : 'Informe seu nome completo.');
});
document.getElementById('email').addEventListener('blur', function () {
  const v = this.value.trim();
  if (!v) setFieldError('email', 'erro-email', 'Informe seu e-mail.');
  else if (!isValidEmail(v)) setFieldError('email', 'erro-email', 'E-mail inválido.');
  else setFieldError('email', 'erro-email', '');
});
document.getElementById('telefone').addEventListener('blur', function () {
  const v = this.value.trim();
  if (!v) setFieldError('telefone', 'erro-telefone', 'Informe seu telefone.');
  else if (!isValidPhone(v)) setFieldError('telefone', 'erro-telefone', 'Telefone inválido.');
  else setFieldError('telefone', 'erro-telefone', '');
});
document.getElementById('objetivo').addEventListener('change', function () {
  setFieldError('objetivo', 'erro-objetivo', this.value ? '' : 'Selecione seu objetivo.');
});

/**
 * generate-config.js
 * Lê o arquivo .env da raiz do projeto e gera js/config.js
 * com as variáveis de ambiente que o frontend precisa.
 *
 * Uso: node scripts/generate-config.js
 * (ou via npm script: npm run build:config)
 */

const fs   = require('fs');
const path = require('path');

const ROOT      = path.resolve(__dirname, '..');
const ENV_FILE  = path.join(ROOT, '.env');
const OUT_FILE  = path.join(ROOT, 'js', 'config.js');

// ── 1. Lê e parseia o .env ──────────────────────────────────────
if (!fs.existsSync(ENV_FILE)) {
  console.error('❌  Arquivo .env não encontrado em:', ENV_FILE);
  process.exit(1);
}

const envContent = fs.readFileSync(ENV_FILE, 'utf-8');
const env = {};

for (const line of envContent.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;          // ignora comentários/linhas vazias
  const idx = trimmed.indexOf('=');
  if (idx === -1) continue;
  const key   = trimmed.slice(0, idx).trim();
  const value = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, ''); // remove aspas opcionais
  env[key] = value;
}

// ── 2. Extrai apenas as variáveis que o frontend precisa ────────
const APPS_SCRIPT_URL = env['APP_SCRIPT_URL'] || '';

if (!APPS_SCRIPT_URL) {
  console.warn('⚠️   APP_SCRIPT_URL não encontrada no .env — config.js será gerado com valor vazio.');
}

// ── 3. Gera o js/config.js ──────────────────────────────────────
const output = `/* AUTO-GERADO por scripts/generate-config.js — NÃO edite manualmente */
/* Adicione js/config.js ao .gitignore para não expor segredos no repositório */
const APP_CONFIG = {
  APPS_SCRIPT_URL: ${JSON.stringify(APPS_SCRIPT_URL)},
};
`;

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, output, 'utf-8');

console.log('✅  js/config.js gerado com sucesso!');
console.log('    APPS_SCRIPT_URL:', APPS_SCRIPT_URL ? APPS_SCRIPT_URL.slice(0, 50) + '…' : '(vazio)');

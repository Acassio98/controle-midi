// Valida os perfis de equipamentos antes de publicar.
import { readFileSync } from 'node:fs';

const dir = new URL('../web/profiles/', import.meta.url);
const { files } = JSON.parse(readFileSync(new URL('index.json', dir), 'utf8'));
const perfis = files.flatMap(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
const ids = new Set();
let erros = 0;
const erro = m => { console.error('ERRO: ' + m); erros++; };

for (const p of perfis) {
  if (!p.id || !p.brand || !p.model || !p.type) erro(`perfil incompleto: ${JSON.stringify(p).slice(0, 80)}`);
  if (ids.has(p.id)) erro(`id repetido: ${p.id}`);
  ids.add(p.id);
  if (!['keyboard', 'guitar', 'pedalboard'].includes(p.type)) erro(`${p.id}: tipo inválido (${p.type})`);
  if (p.verified && !(p.sources ?? []).length) erro(`${p.id}: perfil conferido precisa de "sources"`);
  for (const a of p.actions ?? []) {
    for (const n of [a.cc, a.value, a.release ?? 0]) if (!Number.isInteger(n) || n < 0 || n > 127) erro(`${p.id}: ação inválida "${a.label}"`);
  }
  for (const k of [...(p.knobs ?? []), ...(p.toggles ?? [])]) {
    if (!Number.isInteger(k.cc) || k.cc < 0 || k.cc > 127) erro(`${p.id}: CC inválido em "${k.label}"`);
  }
}
for (const p of perfis) if (p.extends && !ids.has(p.extends)) erro(`${p.id}: extends desconhecido (${p.extends})`);

console.log(`${perfis.length} perfis verificados, ${erros} erro(s).`);
process.exit(erros ? 1 : 0);

import { midi, sendCC, sendPC, sendProgram, sendNote } from './midi.js';
import { knob, piano, createMeter } from './ui.js';

const $ = s => document.querySelector(s);
const TIPOS = {
  keyboard: { nome: 'Teclado', cor: '#ffb020', icone: '🎹' },
  guitar: { nome: 'Guitarra', cor: '#ff5a36', icone: '🎸' },
  pedalboard: { nome: 'Pedaleira', cor: '#55d8ff', icone: '🎚️' },
};
const CONEXAO = { usb: 'cabo USB', din: 'MIDI DIN via interface', ble: 'Bluetooth MIDI' };
const guarda = {
  ler(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } },
};
const linhas = [];
const log = (a, b) => { linhas.unshift(`${a}: ${b}`); linhas.length = Math.min(linhas.length, 8); const el = $('#log'); if (el) el.textContent = linhas.join('\n'); };
const status = t => { $('#status').textContent = t; };
const nivel = createMeter($('#meter'));
const telas = {};
let perfis = [];
let simulador = false;

function setConnection(kind, title, text) {
  $('#connectionTitle').textContent = title;
  status(text);
  $('#statusDot').className = `status-dot ${kind}`;
}

function diagnosticar() {
  const secure = window.isSecureContext || location.hostname === 'localhost';
  const supported = midi.supported;
  const ok = secure && supported;
  const detail = !secure ? 'Abra pelo endereço HTTPS publicado ou em localhost.' : !supported ? 'Este navegador não oferece Web MIDI. Use Chrome no Android, Chrome ou Edge no computador.' : '';
  $('#diagnostic').textContent = detail;
  $('#conn').disabled = !ok;
  if (!ok) setConnection('error', 'Navegador incompatível', detail);
  else setConnection('idle', 'Pronto para conectar', 'Toque em Conectar MIDI e aceite a permissão do Chrome.');
  return ok;
}

async function carregarPerfis() {
  const { files } = await (await fetch('profiles/index.json')).json();
  const todos = (await Promise.all(files.map(async f => (await fetch(`profiles/${f}`)).json()))).flat();
  const porId = new Map(todos.map(p => [p.id, p]));
  return todos.map(p => ({ ...(porId.get(p.extends) ?? {}), ...p }));
}

function dica(p) {
  const partes = [];
  if (p.role === 'controller') partes.push('Este equipamento é controlador MIDI e envia comandos para outro aparelho.');
  if (p.connection?.length) partes.push(`${p.verified ? 'Conexão confirmada: ' : 'Conexão catalogada: '}${p.connection.map(c => CONEXAO[c]).join(' ou ')}.`);
  else if (p.connectionUnknown) partes.push('Conexão não confirmada; confira o manual do fabricante.');
  if (p.notes) partes.push(p.notes);
  partes.push(p.verified ? 'Mapeamento conferido em fonte pública.' : 'Mapeamento não verificado; ajuste os CCs antes do uso ao vivo.');
  return partes.join(' ');
}

function criarPainelConexao(s, tipo, p, saida, canal) {
  s.querySelector('.conn-panel').innerHTML = `<div class="section-title"><h2>${TIPOS[tipo].nome}</h2><span class="badge">${p.verified ? 'VERIFICADO' : 'CC EDITÁVEL'}</span></div><label>Perfil do equipamento<select class="prof"></select></label><p class="hint"></p><div class="row"><label>Saída MIDI<select class="out"></select></label><label class="chw">Canal<select class="ch"></select></label></div><div class="row-actions"><button class="btn help" type="button">Como conectar</button><button class="btn refresh" type="button">Atualizar dispositivos</button></div>`;
}

function montarTela(tipo) {
  const t = TIPOS[tipo];
  const s = document.createElement('section');
  s.className = 'screen'; s.hidden = true;
  s.innerHTML = '<div class="panel conn-panel"></div><div class="panel controls-panel"><div class="section-title"><h2>Controles rápidos</h2><label class="ed"><input type="checkbox"> Editar CC</label></div><div class="knobs"></div></div><div class="extra"></div><pre class="log" id="log" aria-live="polite">Nenhum comando enviado ainda.</pre>';
  $('#screens').append(s);
  const out = () => s.querySelector('.out').value;
  const canal = () => +s.querySelector('.ch').value || 1;
  telas[tipo] = { s, tipo, cor: t.cor, out, canal };
  const draw = () => {
    const p = perfis.find(x => x.id === s.querySelector('.prof').value);
    if (!p) return;
    guarda.gravar(`perfil:${tipo}`, p.id);
    s.querySelector('.hint').textContent = dica(p);
    for (const u of p.sources ?? []) { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = ` Fonte: ${new URL(u).hostname}`; s.querySelector('.hint').append(a); }
    const knobs = s.querySelector('.knobs'), extra = s.querySelector('.extra'); knobs.innerHTML = ''; extra.innerHTML = '';
    for (const k of structuredClone(p.knobs ?? [])) {
      const chave = `cc:${p.id}:${k.label}`; k.cc = guarda.ler(chave) ?? k.cc;
      knob(knobs, k, v => { nivel(v); sendCC(out, canal(), k.cc, v, log); }, cc => guarda.gravar(chave, cc));
    }
    if (tipo === 'keyboard') montarTeclado(extra, out, canal);
    if (tipo === 'guitar') montarEfeitos(extra, p, out, canal);
    if (tipo === 'pedalboard') montarPedaleira(extra, p, out, canal);
  };
  criarPainelConexao(s, tipo, perfis.find(x => x.type === tipo) ?? {}, out, canal);
  const prof = s.querySelector('.prof'), ch = s.querySelector('.ch');
  const lista = perfis.filter(p => p.type === tipo);
  for (let i = 1; i <= 16; i++) ch.add(new Option(`Canal ${i}`, i));
  for (const marca of [...new Set(lista.map(p => p.brand))]) { const g = document.createElement('optgroup'); g.label = marca; lista.filter(p => p.brand === marca).forEach(p => g.append(new Option(p.model, p.id))); prof.append(g); }
  prof.value = guarda.ler(`perfil:${tipo}`) ?? lista[0]?.id; ch.value = guarda.ler(`canal:${tipo}`) ?? 1;
  prof.onchange = draw; ch.onchange = () => guarda.gravar(`canal:${tipo}`, +ch.value);
  s.querySelector('.ed input').onchange = e => s.querySelector('.controls-panel').classList.toggle('edit', e.target.checked);
  s.querySelector('.help').onclick = () => $('#helpDialog').showModal();
  s.querySelector('.refresh').onclick = atualizarSaidas;
  draw();
}

function montarTeclado(extra, out, canal) {
  const sustain = document.createElement('div');
  sustain.className = 'panel sustain-panel';
  sustain.innerHTML = '<div class="section-title"><h2>Sustain MIDI</h2><span class="badge">CC 64</span></div><div class="sustain-actions"><button class="btn sustain-hold" type="button">Sustain momentâneo</button><button class="btn sustain-latch" type="button">Modo trava: toque para ligar/desligar</button></div><p class="hint">No modo trava, toque uma tecla para mantê-la ligada e toque a mesma tecla novamente para desligá-la. O acorde fica sustentado até você desligar cada nota.</p><button class="btn sustain-test" type="button">Testar MIDI</button>';
  let sustainOn = false;
  let travaNotas = false;
  const notasPressionadas = new Set(), notasAguardandoSoltar = new Set();
  const enviarNota = (n, on) => {
    if (on) {
      notasPressionadas.add(n);
      notasAguardandoSoltar.delete(n);
      sendNote(out(), canal(), n, true);
      log('Nota', `${n} liga`);
      return;
    }
    notasPressionadas.delete(n);
    if (sustainOn && !travaNotas) {
      notasAguardandoSoltar.add(n);
      log('Sustain', `Nota ${n} mantida`);
      return;
    }
    sendNote(out(), canal(), n, false);
    log('Nota', `${n} solta`);
  };
  const liberarNotas = () => {
    for (const n of notasAguardandoSoltar) sendNote(out(), canal(), n, false);
    if (notasAguardandoSoltar.size) log('Sustain', `${notasAguardandoSoltar.size} nota(s) liberada(s)`);
    notasAguardandoSoltar.clear();
  };
  const sustainValue = value => {
    sustainOn = value >= 64;
    sendCC(out, canal(), 64, sustainOn ? 127 : 0, log);
    if (!sustainOn) liberarNotas();
  };
  const hold = sustain.querySelector('.sustain-hold');
  hold.onpointerdown = e => { e.preventDefault(); hold.setPointerCapture?.(e.pointerId); hold.classList.add('on'); sustainValue(127); };
  ['pointerup', 'pointercancel'].forEach(event => hold.addEventListener(event, () => { if (!hold.classList.contains('on')) return; hold.classList.remove('on'); sustainValue(0); }));
  sustain.querySelector('.sustain-test').onclick = () => { sustainValue(127); sendNote(out(), canal(), 60, true); log('Teste MIDI', 'Nota 60 + sustain'); setTimeout(() => { sendNote(out(), canal(), 60, false); sustainValue(0); log('Teste MIDI', 'Nota 60 solta'); }, 650); };
  extra.append(sustain);
  const box = document.createElement('div'); box.className = 'panel'; box.innerHTML = '<div class="section-title"><h2>Teclado de teste</h2><span class="badge">NOTE ON/OFF</span></div><div class="bank-row"><label>Banco MSB (CC 0)<input class="bank-msb" type="number" min="0" max="127" value="0"></label><label>Banco LSB (CC 32)<input class="bank-lsb" type="number" min="0" max="127" value="0"></label></div>';
  const pianoControl = piano(box, enviarNota);
  const latch = sustain.querySelector('.sustain-latch');
  latch.onclick = () => { const on = latch.classList.toggle('on'); travaNotas = on; pianoControl.setLatch(on); latch.textContent = on ? 'Desligar trava das notas' : 'Modo trava: toque para ligar/desligar'; sustainValue(on ? 127 : 0); };
  const snd = document.createElement('div'); snd.className = 'snd'; snd.innerHTML = '<button class="btn" aria-label="Som anterior">−</button><span>Som 1</span><button class="btn" aria-label="Próximo som">+</button>';
  let n = 0; const [menos, , mais] = [...snd.children]; const valor = sel => Math.max(0, Math.min(127, Math.round(+sel.value || 0))); const troca = d => { n = Math.max(0, Math.min(127, n + d)); snd.children[1].textContent = `Som ${n + 1}`; sendProgram(out(), canal(), n, valor(box.querySelector('.bank-msb')), valor(box.querySelector('.bank-lsb')), log); }; menos.onclick = () => troca(-1); mais.onclick = () => troca(1); box.append(snd); extra.append(box);
}

function montarEfeitos(extra, p, out, canal) {
  const efeitos = p.effects ?? p.toggles ?? [];
  if (!efeitos.length) return;
  const box = document.createElement('div'); box.className = 'panel effects-panel';
  box.innerHTML = '<div class="section-title"><h2>Efeitos de saída</h2><span class="badge">CC EDITÁVEL</span></div><div class="effects"></div>';
  for (const efeito of efeitos) {
    const b = document.createElement('button'); b.className = 'fx'; b.type = 'button'; b.innerHTML = `<i></i><span>${efeito.label}</span><small>CC ${efeito.cc}</small>`;
    b.onclick = () => { const on = b.classList.toggle('on'); sendCC(out, canal(), efeito.cc, on ? 127 : 0, log); };
    box.querySelector('.effects').append(b);
  }
  extra.append(box);
}

function montarPedaleira(extra, p, out, canal) {
  const box = document.createElement('div'); box.className = 'panel stage-panel';
  box.innerHTML = '<div class="section-title"><h2>Presets e footswitches</h2><button class="btn tap">Tap tempo</button></div><div class="pres"></div><div class="pds"></div><div class="acts"></div>';
  const pres = box.querySelector('.pres');
  for (let i = 0; i < (p.presets ?? 8); i++) { const b = document.createElement('button'); b.className = 'pre'; b.textContent = i + 1; b.onclick = () => { [...pres.children].forEach(x => x.classList.toggle('on', x === b)); sendPC(out(), canal(), i); log('Preset', i + 1); }; pres.append(b); }
  for (const tg of p.toggles ?? []) { const b = document.createElement('button'); b.className = 'pd'; b.innerHTML = `<i></i><b></b><span>${tg.label}</span>`; b.onclick = () => { const on = b.classList.toggle('on'); sendCC(out, canal(), tg.cc, on ? 127 : 0, log); }; box.querySelector('.pds').append(b); }
  for (const a of p.actions ?? []) { const b = document.createElement('button'); b.className = 'act'; b.textContent = a.label; const envia = v => { midi.send(out(), [0xB0 | (canal() - 1), a.cc, v]); log('CC', `${a.cc} = ${v}`); }; b.onpointerdown = e => { e.preventDefault(); b.classList.add('on'); envia(a.value); }; ['pointerup','pointerleave','pointercancel'].forEach(e => b.addEventListener(e, () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); if (a.release !== undefined) envia(a.release); })); box.querySelector('.acts').append(b); }
  box.querySelector('.tap').onclick = () => { midi.send(out(), [0xB0 | (canal() - 1), 64, 127]); log('Tap tempo', 'CC 64 = 127'); };
  extra.append(box);
}

function atualizarSaidas() {
  for (const t of Object.values(telas)) { const select = t.s.querySelector('.out'), atual = select.value; select.innerHTML = ''; select.add(new Option(midi.outputs().length ? 'Selecione um dispositivo' : 'Nenhum (simulação)', '')); midi.outputs().forEach(o => select.add(new Option(o.name, o.id))); if ([...select.options].some(o => o.value === atual)) select.value = atual; else if (midi.outputs().length === 1) select.value = midi.outputs()[0].id; }
  const count = midi.outputs().length;
  if (midi.simulated) setConnection('connected', 'Simulador MIDI ativo', 'Os comandos aparecem no histórico sem equipamento físico.');
  else if (count) setConnection('connected', 'MIDI disponível', `${count} saída(s) e ${midi.inputs().length} entrada(s) encontradas.`);
  else if (!simulador) setConnection('idle', 'Nenhum dispositivo ainda', 'Conecte por USB OTG ou Bluetooth MIDI e toque em Atualizar dispositivos.');
}

function irPara(tipo) { Object.values(telas).forEach(t => { t.s.hidden = t.tipo !== tipo; }); document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tipo)); document.documentElement.style.setProperty('--c', TIPOS[tipo].cor); guarda.gravar('aba', tipo); }

function instalarSimulador() {
  if (midi.supported && !location.search.includes('simulator=1')) return;
  const b = document.createElement('button'); b.className = 'btn simulator'; b.textContent = 'Abrir modo simulador'; b.onclick = () => { simulador = true; midi.enableSimulator(); setConnection('connected', 'Simulador MIDI ativo', 'Os comandos aparecem no histórico sem equipamento físico.'); atualizarSaidas(); }; $('.connection').append(b);
  b.style.display = 'block';
}

async function iniciar() {
  diagnosticar(); instalarSimulador();
  try { perfis = await carregarPerfis(); } catch { setConnection('error', 'Erro ao carregar perfis', 'Verifique a conexão e tente novamente.'); return; }
  for (const [tipo, t] of Object.entries(TIPOS)) { montarTela(tipo); const b = document.createElement('button'); b.className = 'tab'; b.dataset.t = tipo; b.setAttribute('role', 'tab'); b.innerHTML = `<span>${t.icone}</span>${t.nome}`; b.onclick = () => irPara(tipo); $('#nav').append(b); }
  $('#conn').onclick = async () => { if (!diagnosticar()) return; try { setConnection('pending', 'Solicitando permissão', 'Aceite o acesso aos dispositivos MIDI no Chrome.'); await midi.connect(atualizarSaidas); atualizarSaidas(); } catch (e) { setConnection('error', 'Permissão não concedida', e.name === 'SecurityError' ? 'Permita MIDI nas configurações do site e tente novamente.' : (e.message || 'Não foi possível acessar o MIDI.')); } };
  atualizarSaidas(); irPara(TIPOS[guarda.ler('aba')] ? guarda.ler('aba') : 'pedalboard');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
iniciar();

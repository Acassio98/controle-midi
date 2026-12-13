export const midi = {
  access: null,
  simulated: false,
  supported: 'requestMIDIAccess' in navigator,
  async connect(onChange) {
    if (this.simulated) return;
    if (!this.supported) throw new Error('Este navegador não tem Web MIDI. Use Chrome no Android ou Chrome/Edge no computador.');
    if (!window.isSecureContext && location.hostname !== 'localhost') throw new Error('Web MIDI exige HTTPS ou localhost.');
    this.access = await navigator.requestMIDIAccess();
    this.access.onstatechange = onChange;
    this.access.inputs.forEach(input => input.onmidimessage = e => window.dispatchEvent(new CustomEvent('midi-message', { detail: [...e.data] })));
    onChange?.();
  },
  enableSimulator() { this.simulated = true; this.access = { outputs: new Map([['simulator', { id: 'simulator', name: 'MIDI Simulator', send: bytes => window.dispatchEvent(new CustomEvent('midi-sent', { detail: [...bytes] })) }]]), inputs: new Map() }; },
  outputs() { return this.access ? [...this.access.outputs.values()] : []; },
  inputs() { return this.access ? [...this.access.inputs.values()] : []; },
  send(outId, bytes) { const saida = outId && this.access?.outputs.get(outId); if (saida) saida.send(bytes); return Boolean(saida); },
};

const pendentes = new Map();
let agendado = false;
export function sendCC(getOut, ch, cc, value, log) {
  const safe = Math.max(0, Math.min(127, Math.round(value)));
  pendentes.set(`${ch}:${cc}`, { getOut, ch, cc, value: safe, log });
  if (agendado) return;
  agendado = true;
  requestAnimationFrame(() => {
    agendado = false;
    for (const p of pendentes.values()) { const ok = midi.send(p.getOut(), [0xB0 | (p.ch - 1), p.cc, p.value]); p.log(ok ? 'Enviado' : 'Simulado', `CC ${p.cc} = ${p.value}`); }
    pendentes.clear();
  });
}
export const sendPC = (out, ch, n) => midi.send(out, [0xC0 | (ch - 1), Math.max(0, Math.min(127, n))]);
export function sendProgram(out, ch, program, msb = 0, lsb = 0, log) {
  const channel = 0xB0 | (ch - 1);
  const pc = Math.max(0, Math.min(127, Math.round(program)));
  const bankMsb = Math.max(0, Math.min(127, Math.round(msb)));
  const bankLsb = Math.max(0, Math.min(127, Math.round(lsb)));
  const ok = midi.send(out, [channel, 0, bankMsb]) && midi.send(out, [channel, 32, bankLsb]) && midi.send(out, [0xC0 | (ch - 1), pc]);
  log?.(ok ? 'Enviado' : 'Simulado', `Banco ${bankMsb}/${bankLsb} · Program Change ${pc}`);
  return ok;
}
export const sendNote = (out, ch, n, on) => midi.send(out, [(on ? 0x90 : 0x80) | (ch - 1), n, on ? 100 : 0]);

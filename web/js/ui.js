// Componentes visuais: botão giratório, piano e medidor de LEDs.
export function createMeter(host) {
  const leds = Array.from({ length: 12 }, () => host.appendChild(document.createElement('span')));
  return v => leds.forEach((l, i) => { l.className = i < v / 127 * 12 ? (i > 9 ? 'on red' : 'on') : ''; });
}

export function knob(host, spec, onChange, onCC) {
  const el = document.createElement('div');
  el.className = 'knob';
  let h = '<div class="kd" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="127"><div class="body"></div><svg viewBox="0 0 88 88" aria-hidden="true">';
  for (let i = 0; i < 21; i++) {
    const a = (135 + 270 * i / 20) * Math.PI / 180, f = n => n.toFixed(1);
    h += `<line class="led" x1="${f(44 + 42 * Math.cos(a))}" y1="${f(44 + 42 * Math.sin(a))}" x2="${f(44 + 35 * Math.cos(a))}" y2="${f(44 + 35 * Math.sin(a))}"/>`;
  }
  h += '<line class="ptr" x1="44" y1="21" x2="44" y2="36"/></svg></div><div class="val"></div><div class="lab"></div><input class="ccn" type="number" min="0" max="127">';
  el.innerHTML = h;
  el.querySelector('.lab').textContent = spec.label;
  const dial = el.querySelector('.kd'), cc = el.querySelector('.ccn');
  dial.setAttribute('aria-label', spec.label);
  cc.setAttribute('aria-label', 'Número CC de ' + spec.label);
  cc.value = spec.cc;
  host.append(el);

  const leds = [...el.querySelectorAll('.led')], ptr = el.querySelector('.ptr'), val = el.querySelector('.val');
  let v = -1, sy = 0, sx = 0, sv = 0;
  const set = n => {
    n = Math.max(0, Math.min(127, Math.round(n)));
    if (n === v) return false;
    v = n;
    const t = n / 127;
    leds.forEach((l, i) => l.classList.toggle('on', i / 20 <= t + .0001));
    ptr.setAttribute('transform', `rotate(${-135 + 270 * t} 44 44)`);
    val.textContent = String(n).padStart(3, '0');
    dial.setAttribute('aria-valuenow', n);
    return true;
  };
  const mudou = () => onChange(v);

  dial.addEventListener('pointerdown', e => { dial.setPointerCapture(e.pointerId); sy = e.clientY; sx = e.clientX; sv = v; e.preventDefault(); });
  dial.addEventListener('pointermove', e => { if (dial.hasPointerCapture(e.pointerId) && set(sv + (sy - e.clientY) * .8 + (e.clientX - sx) * .4)) mudou(); });
  dial.addEventListener('dblclick', () => { if (set(spec.default ?? 0)) mudou(); });
  dial.addEventListener('keydown', e => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (d) { e.preventDefault(); if (set(v + d * (e.shiftKey ? 10 : 1))) mudou(); }
  });
  cc.addEventListener('change', () => {
    spec.cc = Math.max(0, Math.min(127, Math.round(+cc.value || 0)));
    cc.value = spec.cc;
    onCC(spec.cc);
  });
  set(spec.default ?? 0);
}

export function piano(host, onNote) {
  const brancas = [60, 62, 64, 65, 67, 69, 71, 72], pretas = { 61: 0, 63: 1, 66: 3, 68: 4, 70: 5 }, w = 100 / brancas.length;
  const p = document.createElement('div');
  p.className = 'piano';
  let latch = false;
  const teclas = [];
  const tecla = (n, left, width, cls) => {
    const k = document.createElement('button');
    k.className = cls;
    k.setAttribute('aria-label', 'Nota ' + n);
    k.style.left = left + '%';
    k.style.width = width + '%';
    let on = false;
    const liga = e => {
      e.preventDefault();
      if (latch) { on = !on; k.classList.toggle('on', on); onNote(n, on); return; }
      if (on) return;
      k.setPointerCapture?.(e.pointerId); on = true; k.classList.add('on'); onNote(n, true);
    };
    const desliga = () => { if (latch || !on) return; on = false; k.classList.remove('on'); onNote(n, false); };
    k.addEventListener('pointerdown', liga);
    ['pointerup', 'pointercancel'].forEach(t => k.addEventListener(t, desliga));
    teclas.push({ release: desliga });
    p.append(k);
  };
  brancas.forEach((n, i) => tecla(n, i * w, w, 'wk'));
  Object.entries(pretas).forEach(([n, i]) => tecla(+n, (i + 1) * w - w * .3, w * .6, 'bk'));
  host.append(p);
  return { setLatch(on) { latch = on; if (!on) teclas.forEach(t => t.release()); } };
}

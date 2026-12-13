import 'dart:math' as math;
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_midi_command/flutter_midi_command.dart';
import 'package:flutter_midi_command_ble/flutter_midi_command_ble.dart';

void main() => runApp(const ControleMidiApp());

/// Conexão MIDI compartilhada pelas três telas.
class MidiHub extends ChangeNotifier {
  final MidiCommand midi = MidiCommand();
  List<MidiDevice> devices = [];
  final Map<String, String?> selected = {'teclado': null, 'guitarra': null, 'pedaleira': null};
  final Map<String, int> channel = {'teclado': 1, 'guitarra': 1, 'pedaleira': 1};
  final ValueNotifier<int> level = ValueNotifier(0);
  String status = 'Procurando equipamentos…';

  Future<void> init() async {
    try {
      midi.configureBleTransport(UniversalBleMidiTransport());
      midi.onMidiSetupChanged?.listen((_) => refresh());
      await midi.waitUntilBluetoothIsInitialized();
      await midi.startScanningForBluetoothDevices();
    } catch (_) {}
    await refresh();
  }

  Future<void> refresh() async {
    devices = await midi.devices ?? <MidiDevice>[];
    status = devices.isEmpty
        ? 'Nenhum equipamento. Conecte por USB ou Bluetooth.'
        : '${devices.length} equipamento(s) encontrado(s).';
    notifyListeners();
  }

  Future<void> select(String tab, String? id) async {
    selected[tab] = id;
    notifyListeners();
    if (id == null) return;
    try {
      await midi.connectToDevice(devices.firstWhere((d) => d.id == id));
    } catch (e) {
      status = 'Não consegui conectar: $e';
      notifyListeners();
    }
  }

  void setChannel(String tab, int c) {
    channel[tab] = c;
    notifyListeners();
  }

  void _send(String tab, List<int> bytes) {
    final id = selected[tab];
    if (id == null) return; // sem equipamento: modo simulação
    midi.sendData(Uint8List.fromList(bytes), deviceId: id);
  }

  void cc(String tab, int number, int value) {
    _send(tab, [0xB0 | (channel[tab]! - 1), number, value]);
    level.value = value;
  }

  void pc(String tab, int program) => _send(tab, [0xC0 | (channel[tab]! - 1), program]);

  void note(String tab, int n, bool on) =>
      _send(tab, [(on ? 0x90 : 0x80) | (channel[tab]! - 1), n, on ? 100 : 0]);
}

class KnobSpec {
  final String label;
  final int cc, init;
  const KnobSpec(this.label, this.cc, this.init);
}

class Inst {
  final String id, title;
  final Color color;
  final IconData icon;
  final List<KnobSpec> knobs;
  const Inst(this.id, this.title, this.color, this.icon, this.knobs);
}

// Grave, médio, agudo e efeitos não têm número MIDI padrão: ajuste pelo manual.
const insts = <Inst>[
  Inst('teclado', 'Teclado', Color(0xFFFFB020), Icons.piano, [
    KnobSpec('Volume', 7, 100), KnobSpec('Brilho', 74, 64), KnobSpec('Reverb', 91, 40),
    KnobSpec('Coro', 93, 0), KnobSpec('Modulação', 1, 0), KnobSpec('Expressão', 11, 127),
  ]),
  Inst('guitarra', 'Guitarra', Color(0xFFFF5A36), Icons.music_note, [
    KnobSpec('Ganho', 80, 64), KnobSpec('Grave', 85, 64), KnobSpec('Médio', 86, 64),
    KnobSpec('Agudo', 87, 64), KnobSpec('Presença', 88, 64), KnobSpec('Volume', 7, 100),
  ]),
  Inst('pedaleira', 'Pedaleira', Color(0xFF35D0FF), Icons.tune, [
    KnobSpec('Drive', 81, 0), KnobSpec('Modulação', 82, 0), KnobSpec('Delay', 83, 0),
    KnobSpec('Reverb', 84, 0), KnobSpec('Volume', 7, 100), KnobSpec('Expressão', 11, 64),
  ]),
];

class ControleMidiApp extends StatelessWidget {
  const ControleMidiApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Controle MIDI',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(brightness: Brightness.dark, useMaterial3: true),
        home: const Shell(),
      );
}

class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  final hub = MidiHub();
  int i = 0;

  @override
  void initState() {
    super.initState();
    hub.init();
  }

  @override
  Widget build(BuildContext context) {
    final inst = insts[i];
    return Scaffold(
      body: AnimatedContainer(
        duration: const Duration(milliseconds: 400),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color.lerp(const Color(0xFF1A1613), inst.color, .10)!, const Color(0xFF0B0A09)],
          ),
        ),
        child: SafeArea(
          child: AnimatedBuilder(
            animation: hub,
            builder: (_, __) => Column(children: [
              Header(hub: hub, inst: inst),
              Expanded(
                child: IndexedStack(index: i, children: [
                  for (final x in insts)
                    SingleChildScrollView(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                      child: InstrumentPage(hub: hub, inst: x),
                    ),
                ]),
              ),
            ]),
          ),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: i,
        indicatorColor: inst.color.withOpacity(.25),
        onDestinationSelected: (v) => setState(() => i = v),
        destinations: [for (final x in insts) NavigationDestination(icon: Icon(x.icon), label: x.title)],
      ),
    );
  }
}

class Header extends StatelessWidget {
  final MidiHub hub;
  final Inst inst;
  const Header({super.key, required this.hub, required this.inst});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 4),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Text('CONTROLE MIDI',
                style: TextStyle(letterSpacing: 3, fontWeight: FontWeight.w800, fontSize: 14, color: inst.color)),
            const Spacer(),
            ValueListenableBuilder<int>(
              valueListenable: hub.level,
              builder: (_, v, __) => Row(children: [
                for (var n = 0; n < 12; n++)
                  Container(
                    width: 6, height: 14, margin: const EdgeInsets.only(left: 3),
                    decoration: BoxDecoration(
                      color: n < v / 127 * 12 ? (n > 9 ? Colors.redAccent : inst.color) : Colors.white12,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
              ]),
            ),
          ]),
          const SizedBox(height: 4),
          Text(hub.status, style: const TextStyle(color: Colors.white54, fontSize: 12)),
        ]),
      );
}

class Panel extends StatelessWidget {
  final Widget child;
  const Panel({super.key, required this.child});
  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          gradient: const LinearGradient(
              begin: Alignment.topLeft, end: Alignment.bottomRight,
              colors: [Color(0xFF2B2A2E), Color(0xFF18171A)]),
          border: Border.all(color: Colors.white12),
          boxShadow: const [BoxShadow(color: Colors.black54, blurRadius: 18, offset: Offset(0, 8))],
        ),
        child: child,
      );
}

class InstrumentPage extends StatelessWidget {
  final MidiHub hub;
  final Inst inst;
  const InstrumentPage({super.key, required this.hub, required this.inst});

  @override
  Widget build(BuildContext context) {
    final sel = hub.devices.any((d) => d.id == hub.selected[inst.id]) ? hub.selected[inst.id] : null;
    return Column(children: [
      Panel(
        child: Row(children: [
          Expanded(
            child: DropdownButton<String>(
              isExpanded: true, value: sel, underline: const SizedBox(),
              hint: Text(hub.devices.isEmpty ? 'Sem equipamento (simulação)' : 'Escolha o equipamento'),
              items: [for (final d in hub.devices) DropdownMenuItem(value: d.id, child: Text(d.name, overflow: TextOverflow.ellipsis))],
              onChanged: (v) => hub.select(inst.id, v),
            ),
          ),
          const SizedBox(width: 8),
          DropdownButton<int>(
            value: hub.channel[inst.id], underline: const SizedBox(),
            items: [for (var c = 1; c <= 16; c++) DropdownMenuItem(value: c, child: Text('Canal $c'))],
            onChanged: (v) => hub.setChannel(inst.id, v ?? 1),
          ),
          IconButton(onPressed: hub.refresh, icon: const Icon(Icons.refresh)),
        ]),
      ),
      Panel(
        child: Wrap(
          alignment: WrapAlignment.spaceEvenly, spacing: 8, runSpacing: 18,
          children: [
            for (final k in inst.knobs)
              Knob(label: k.label, color: inst.color, initial: k.init, onChanged: (v) => hub.cc(inst.id, k.cc, v)),
          ],
        ),
      ),
      if (inst.id == 'teclado') Panel(child: PianoKeys(hub: hub, color: inst.color)),
      if (inst.id == 'pedaleira') Panel(child: Pedals(hub: hub, color: inst.color)),
    ]);
  }
}

/// Botão giratório: arraste para cima/baixo. Toque duas vezes para voltar ao início.
class Knob extends StatefulWidget {
  final String label;
  final Color color;
  final int initial;
  final ValueChanged<int> onChanged;
  const Knob({super.key, required this.label, required this.color, required this.initial, required this.onChanged});
  @override
  State<Knob> createState() => _KnobState();
}

class _KnobState extends State<Knob> {
  late double v = widget.initial.toDouble();

  void _set(double n) {
    final old = v.round();
    setState(() => v = n.clamp(0, 127).toDouble());
    final nv = v.round();
    if (nv != old) {
      widget.onChanged(nv);
      if (nv ~/ 16 != old ~/ 16) HapticFeedback.selectionClick();
    }
  }

  @override
  Widget build(BuildContext context) => GestureDetector(
        onPanUpdate: (d) => _set(v - d.delta.dy * .8 + d.delta.dx * .4),
        onDoubleTap: () => _set(widget.initial.toDouble()),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          SizedBox(width: 88, height: 88, child: CustomPaint(painter: KnobPainter(v / 127, widget.color))),
          const SizedBox(height: 6),
          Text(v.round().toString().padLeft(3, '0'),
              style: TextStyle(fontFamily: 'monospace', color: widget.color, fontSize: 16, fontWeight: FontWeight.w700)),
          Text(widget.label, style: const TextStyle(color: Colors.white70, fontSize: 12)),
        ]),
      );
}

class KnobPainter extends CustomPainter {
  final double t;
  final Color color;
  KnobPainter(this.t, this.color);

  @override
  void paint(Canvas canvas, Size s) {
    final c = s.center(Offset.zero);
    final r = s.width / 2;
    const start = 0.75 * math.pi, sweep = 1.5 * math.pi;
    Offset at(double a, double d) => c + Offset(math.cos(a), math.sin(a)) * d;

    // Anel de LEDs
    for (var i = 0; i < 21; i++) {
      final f = i / 20, a = start + sweep * f, lit = f <= t + .0001;
      if (lit) {
        canvas.drawLine(at(a, r - 2), at(a, r - 9),
            Paint()..color = color.withOpacity(.55)..strokeWidth = 5..strokeCap = StrokeCap.round
              ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4));
      }
      canvas.drawLine(at(a, r - 2), at(a, r - 9),
          Paint()..color = lit ? color : Colors.white12..strokeWidth = 3..strokeCap = StrokeCap.round);
    }

    // Corpo metálico serrilhado
    final br = r - 16;
    canvas.drawCircle(c + const Offset(0, 3), br,
        Paint()..color = Colors.black54..maskFilter = const MaskFilter.blur(BlurStyle.normal, 5));
    canvas.drawCircle(c, br,
        Paint()..shader = const SweepGradient(colors: [
          Color(0xFF8A8A90), Color(0xFF2E2E33), Color(0xFFB5B5BB), Color(0xFF2E2E33), Color(0xFF8A8A90),
        ]).createShader(Rect.fromCircle(center: c, radius: br)));
    for (var i = 0; i < 36; i++) {
      final a = i * math.pi / 18;
      canvas.drawLine(at(a, br - 3), at(a, br), Paint()..color = Colors.black38..strokeWidth = 1.2);
    }
    canvas.drawCircle(c, br - 6,
        Paint()..shader = const RadialGradient(center: Alignment(-.3, -.4), colors: [Color(0xFF55555C), Color(0xFF1E1E22)])
            .createShader(Rect.fromCircle(center: c, radius: br - 6)));

    // Ponteiro
    final a = start + sweep * t;
    canvas.drawLine(at(a, br - 20), at(a, br - 5),
        Paint()..color = color..strokeWidth = 3.5..strokeCap = StrokeCap.round);
  }

  @override
  bool shouldRepaint(KnobPainter o) => o.t != t || o.color != color;
}

class PianoKeys extends StatefulWidget {
  final MidiHub hub;
  final Color color;
  const PianoKeys({super.key, required this.hub, required this.color});
  @override
  State<PianoKeys> createState() => _PianoKeysState();
}

class _PianoKeysState extends State<PianoKeys> {
  final down = <int>{};
  int sound = 0;
  bool sustain = false;
  static const whites = [60, 62, 64, 65, 67, 69, 71, 72];
  static const blacks = {61: 0, 63: 1, 66: 3, 68: 4, 70: 5};

  void _press(int n, bool on) {
    setState(() => on ? down.add(n) : down.remove(n));
    widget.hub.note('teclado', n, on);
  }

  void _sustain(bool on) {
    setState(() => sustain = on);
    widget.hub.cc('teclado', 64, on ? 127 : 0);
  }

  Widget _key(int n, bool black) {
    final pressed = down.contains(n);
    return Listener(
      onPointerDown: (_) => _press(n, true),
      onPointerUp: (_) => _press(n, false),
      onPointerCancel: (_) => _press(n, false),
      child: Container(
        margin: EdgeInsets.symmetric(horizontal: black ? 0 : 1.5),
        decoration: BoxDecoration(
          color: pressed ? widget.color : (black ? const Color(0xFF111114) : const Color(0xFFEDEBE6)),
          borderRadius: const BorderRadius.vertical(bottom: Radius.circular(8)),
          boxShadow: pressed ? [BoxShadow(color: widget.color.withOpacity(.7), blurRadius: 14)] : null,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Column(children: [
        LayoutBuilder(builder: (_, box) {
          final w = box.maxWidth / whites.length;
          return SizedBox(
            height: 150,
            child: Stack(children: [
              for (var i = 0; i < whites.length; i++)
                Positioned(left: i * w, width: w, top: 0, bottom: 0, child: _key(whites[i], false)),
              for (final e in blacks.entries)
                Positioned(left: (e.value + 1) * w - w * .3, width: w * .6, top: 0, height: 90, child: _key(e.key, true)),
            ]),
          );
        }),
        const SizedBox(height: 12),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          IconButton(
              onPressed: () { setState(() => sound = math.max(0, sound - 1)); widget.hub.pc('teclado', sound); },
              icon: const Icon(Icons.remove_circle_outline)),
          Text('Som ${sound + 1}', style: TextStyle(fontFamily: 'monospace', color: widget.color, fontSize: 18)),
          IconButton(
              onPressed: () { setState(() => sound = math.min(127, sound + 1)); widget.hub.pc('teclado', sound); },
              icon: const Icon(Icons.add_circle_outline)),
        ]),
        const SizedBox(height: 8),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          Listener(
            onPointerDown: (_) => _sustain(true),
            onPointerUp: (_) => _sustain(false),
            onPointerCancel: (_) => _sustain(false),
            child: FilledButton.tonal(onPressed: null, child: const Text('Sustain momentâneo')),
          ),
          const SizedBox(width: 8),
          FilledButton.tonal(
            onPressed: () => _sustain(!sustain),
            child: Text(sustain ? 'Sustain ligado' : 'Sustain trava'),
          ),
        ]),
      ]);
}

class Pedals extends StatefulWidget {
  final MidiHub hub;
  final Color color;
  const Pedals({super.key, required this.hub, required this.color});
  @override
  State<Pedals> createState() => _PedalsState();
}

class _PedalsState extends State<Pedals> {
  int preset = -1;
  final on = <String, bool>{'Drive': false, 'Modulação': false, 'Delay': false, 'Reverb': false};
  static const ccs = {'Drive': 90, 'Modulação': 91, 'Delay': 92, 'Reverb': 93};

  @override
  Widget build(BuildContext context) {
    final c = widget.color;
    return Column(children: [
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (var i = 0; i < 8; i++)
          GestureDetector(
            onTap: () { setState(() => preset = i); widget.hub.pc('pedaleira', i); },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 120), width: 44, height: 44, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: preset == i ? c.withOpacity(.22) : const Color(0xFF1B1B1F),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: preset == i ? c : Colors.white24, width: preset == i ? 2 : 1),
                boxShadow: preset == i ? [BoxShadow(color: c.withOpacity(.6), blurRadius: 12)] : null,
              ),
              child: Text('${i + 1}', style: TextStyle(fontWeight: FontWeight.w700, color: preset == i ? c : Colors.white70)),
            ),
          ),
      ]),
      const SizedBox(height: 20),
      Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
        for (final e in on.entries)
          GestureDetector(
            onTap: () {
              final nv = !e.value;
              setState(() => on[e.key] = nv);
              widget.hub.cc('pedaleira', ccs[e.key]!, nv ? 127 : 0);
              HapticFeedback.lightImpact();
            },
            child: Column(children: [
              Container(
                width: 8, height: 8,
                decoration: BoxDecoration(
                  shape: BoxShape.circle, color: e.value ? c : Colors.white12,
                  boxShadow: e.value ? [BoxShadow(color: c, blurRadius: 8)] : null,
                ),
              ),
              const SizedBox(height: 6),
              Container(
                width: 62, height: 62,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: const RadialGradient(center: Alignment(-.3, -.4), colors: [Color(0xFF6A6A72), Color(0xFF222226)]),
                  border: Border.all(color: e.value ? c : Colors.white24, width: 2),
                ),
              ),
              const SizedBox(height: 6),
              Text(e.key, style: const TextStyle(color: Colors.white70, fontSize: 12)),
            ]),
          ),
      ]),
    ]);
  }
}

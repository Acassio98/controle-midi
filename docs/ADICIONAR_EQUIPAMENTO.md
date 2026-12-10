# Como adicionar um equipamento

1. Abra o manual do equipamento e ache a seção **MIDI Implementation** (ou "MIDI Implementation Chart").
2. Anote os números **CC** de cada controle (volume, ganho, delay, reverb...) e quantos presets existem.
3. Crie um perfil em `web/profiles/models.json` (ou um arquivo novo listado em `web/profiles/index.json`).
4. Rode `node scripts/validate-profiles.mjs`.
5. Marque `"verified": true` só com fonte pública em `"sources"` (manual, MIDI Guide ou documentação do fabricante). O validador exige isso.
6. Botões de um toque (snapshot, tap tempo, footswitch) vão em `"actions"`: `{ "label": "FS1", "cc": 49, "value": 127, "release": 0 }`. `release` é opcional.

## Exemplo

```json
{
  "id": "marca-modelo",
  "extends": "generic-pedalboard",
  "brand": "Marca",
  "model": "Modelo",
  "type": "pedalboard",
  "verified": true,
  "connection": ["usb", "din"],
  "presets": 16,
  "knobs": [
    { "label": "Ganho", "cc": 12, "default": 64 }
  ],
  "toggles": [
    { "label": "Delay", "cc": 20 }
  ]
}
```

Campos: `type` é `keyboard`, `guitar` ou `pedalboard`. `connection` aceita `usb`, `din` e `ble`. `extends` herda os botões do perfil genérico quando você não os define.

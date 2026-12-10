# Fontes e método

## Bases públicas consultadas
- **MIDI Guide** (github.com/pencilresearch/midi, site midi.guide): base aberta e comunitária de CCs e NRPNs por equipamento, em CSV, licença CC-BY-SA 4.0. Tem pastas de BOSS, Line 6, M-VAVE, NUX, Mooer, KORG e Roland, entre outras. Se importar dados dela, é preciso dar crédito e manter a mesma licença nos dados derivados. Partes de cada equipamento podem pertencer ao fabricante.
- **HelixHelp** (helixhelp.netlify.app): documentação da comunidade com a tabela de CCs da família Helix. Fonte dos perfis conferidos da Line 6.

## Método
1. Procurar o equipamento no MIDI Guide ou no manual do fabricante (seção MIDI Implementation).
2. Copiar só números que tenham fonte. Registrar a fonte em `sources`.
3. Testar no aparelho antes de marcar `verified: true` como "funciona".

## Não encontrado
- "SlidePad": nenhuma fonte encontrada com esse nome.

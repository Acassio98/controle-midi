# Controle MIDI

Controle teclados, guitarras (via processador) e pedaleiras por MIDI, com botões giratórios, presets e pedais virtuais. Funciona por **cabo USB** ou **Bluetooth MIDI**.

Duas versões, o mesmo conceito:

| Pasta | O que é | Onde roda |
|---|---|---|
| `web/` | Site instalável (PWA), funciona offline depois do primeiro acesso | Chrome Android, Chrome e Edge no computador. Não roda no Safari do iPhone |
| `app/` | Aplicativo Flutter | Android (e iPhone, com Mac e Xcode) |

## Arquitetura

```
web/js/midi.js      acesso MIDI, envio e agrupamento de mensagens por quadro (desempenho)
web/js/ui.js        botão giratório, piano, medidor de LEDs
web/js/main.js      carrega os perfis e monta as telas
web/profiles/       perfis de equipamentos (JSON): o "driver" de cada modelo
scripts/            validação dos perfis (roda na integração contínua)
```

A interface é gerada a partir do **perfil** do equipamento: botões, números CC, presets e pedais. Para suportar um modelo novo, basta um arquivo de perfil. Veja `docs/ADICIONAR_EQUIPAMENTO.md`.

## Rodar no computador

```
cd web
python -m http.server 8000
```

Abra `http://localhost:8000` no Chrome. O MIDI só funciona em `localhost` ou `https`.

No Android, o Chrome pode usar USB MIDI e Bluetooth MIDI quando o sistema expõe o equipamento como uma porta MIDI. Bluetooth de áudio e conexões proprietárias de aplicativos não aparecem como Web MIDI. No primeiro acesso, toque em **Conectar MIDI** e aceite a permissão do site.

Para testar sem equipamento, abra `http://localhost:8000/?simulator=1` e toque em **Abrir modo simulador**. O simulador valida a navegação e registra os comandos sem enviar nada para um aparelho físico.

O teste automatizado pode ser executado com:

```
python scripts/test_web_midi.py
```

## Publicar no GitHub (site online)

1. Crie o repositório e envie o código (`git init`, `git add .`, `git commit`, `git push`).
2. No GitHub: **Settings > Pages**.
3. Prefira **Source: GitHub Actions** quando a conta tiver runners disponíveis. Como alternativa, selecione **Deploy from a branch**, branch `gh-pages` e pasta `/ (root)`.
4. A branch `gh-pages` deste projeto já contém a aplicação web na raiz para esse modo alternativo.

Depois de mudar arquivos do site, aumente `V` em `web/sw.js` para o cache offline atualizar. A versão atual usa `controle-midi-v2`.

## Estado atual

- Perfis genéricos de teclado, guitarra e pedaleira, com números CC editáveis.
- **4 perfis conferidos com fonte pública** (Line 6 HX Stomp, HX Stomp XL, HX Effects e Helix), em `web/profiles/verified.json`.
- Cerca de 30 modelos catalogados, **sem conferência** (`"verified": false`): tipo de conexão e números CC ainda precisam de fonte.
- Ainda não testado com equipamento real.

## Próximos passos

- Perfis verificados, modelo a modelo, a partir do "MIDI Implementation Chart" de cada manual.
- Receber controladores de pedal (M-Vave Chocolate, Behringer FCB1010) como entrada.
- Cenas salvas, mais efeitos nativos, ícones PNG para instalação.
- Controle de mesas digitais por OSC (Behringer X32/XR18).

## Licença

MIT

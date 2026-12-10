# Controle MIDI (v0.1)

App Flutter para controlar teclado, guitarra (via pedaleira) e pedaleira por MIDI, USB ou Bluetooth.

## Como rodar
1. Instale o Flutter e rode `flutter create controle_midi`.
2. Troque `lib/main.dart` pelo arquivo deste projeto.
3. Dentro da pasta, rode `flutter pub add flutter_midi_command flutter_midi_command_ble`.
4. Conecte o celular e rode `flutter run`.

## Plataformas
- Android: mínimo API 21. As permissões de Bluetooth entram sozinhas com o pacote BLE.
- iPhone: adicione `NSBluetoothAlwaysUsageDescription` no `ios/Runner/Info.plist`.

## Aviso
Código escrito sem compilar nem testar com equipamento real. Se aparecer erro, copie a mensagem e peça o ajuste.

## Próximos passos
Lista de marcas e modelos, receber o Chocolate (pedal MIDI) como entrada, salvar presets e cenas.

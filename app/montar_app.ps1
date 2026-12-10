# Monta o app Controle MIDI no Windows.
# Rode DEPOIS de instalar o Flutter. Deixe este arquivo na mesma pasta que a pasta "lib".
# Para rodar: powershell -ExecutionPolicy Bypass -File .\montar_app.ps1

$aqui = $PSScriptRoot
$destino = Join-Path $env:USERPROFILE "dev"
New-Item -ItemType Directory -Force -Path $destino | Out-Null
Set-Location $destino

function Checar($passo) {
  if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO no passo: $passo. Copie a mensagem acima e mande para o Claude."
    exit 1
  }
}

Write-Host "1/4 Criando o projeto..."
flutter create controle_midi
Checar "criar o projeto"

Write-Host "2/4 Copiando o codigo do app..."
Copy-Item -Force (Join-Path $aqui "lib\main.dart") (Join-Path $destino "controle_midi\lib\main.dart")
Set-Location (Join-Path $destino "controle_midi")

Write-Host "3/4 Instalando os pacotes MIDI..."
flutter pub add flutter_midi_command flutter_midi_command_ble
Checar "instalar os pacotes"

Write-Host "4/4 Procurando o celular..."
flutter devices

Write-Host ""
Write-Host "Pronto. Se o celular apareceu na lista acima, rode: flutter run"
Write-Host "A pasta do projeto fica em: $destino\controle_midi"

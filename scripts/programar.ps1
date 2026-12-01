# Programa "npm run noticias" en el Programador de tareas de Windows.
#   npm run programar                         -> todos los dias a las 09:00 y 18:00
#   npm run programar -- -Horas 08:30,13:00   -> otras horas
#   npm run programar -- -Quitar              -> borra la tarea
param(
  [string[]]$Horas = @('09:00', '18:00'),
  [switch]$Quitar
)

$ErrorActionPreference = 'Stop'
$nombre = 'BotVideoCreator-Noticias'
$raiz = Split-Path -Parent $PSScriptRoot

if ($Quitar) {
  Unregister-ScheduledTask -TaskName $nombre -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Tarea '$nombre' eliminada."
  exit 0
}

# npm run programar -- -Horas 08:30,13:00 llega como un solo texto
$Horas = $Horas | ForEach-Object { $_ -split ',' } | Where-Object { $_ }

$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
# Parentesis obligatorios: sin ellos cmd toma todo lo que sigue al "&" como parte del if y no corre npm.
$comando = "(if not exist out mkdir out) & `"$npm`" run noticias >> out\noticias.log 2>&1"
$accion = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c $comando" -WorkingDirectory $raiz
$disparadores = $Horas | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ }
# StartWhenAvailable: si la PC estaba apagada o dormida a esa hora, corre en cuanto se pueda.
$ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Hours 2) -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $nombre -Action $accion -Trigger $disparadores -Settings $ajustes `
  -Description 'Busca noticias de tecnologia y genera videos (bot-video-creator)' -Force | Out-Null

Write-Host "Tarea '$nombre' programada a las $($Horas -join ', ') en $raiz"
Write-Host "Registro: out\noticias.log   |   Probar ahora: Start-ScheduledTask -TaskName $nombre"

; installer.nsi — Instalador Windows (.exe) da extensão AlmayerWiki Launcher
; Compilado por NSIS: makensis installer.nsi
; Espera a pasta "stage/" com o conteúdo da extensão (manifest.json, app/, src/, icons/).

Unicode True
!include "MUI2.nsh"

Name "AlmayerWiki Launcher"
OutFile "dist\AlmayerWikiExtension-installer.exe"
InstallDir "$LOCALAPPDATA\AlmayerWikiExtension"
RequestExecutionLevel user
ShowInstDetails show

!define MUI_WELCOMEPAGE_TITLE "AlmayerWiki Launcher"
!define MUI_WELCOMEPAGE_TEXT "Este instalador extrai a extensão de browser do AlmayerWiki para o seu usuário e abre a página de extensões do navegador.$\r$\n$\r$\nNenhum arquivo de sistema é alterado. Tudo fica em %LOCALAPPDATA%\AlmayerWikiExtension."

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_LANGUAGE "PortugueseBR"

Section "Instalar Extensão" SecMain
  ; Remove arquivos que instalacoes antigas deixaram achatados na raiz
  ; (o bug antigo copiava o conteudo de app/src/icons direto para $INSTDIR)
  Delete "$INSTDIR\index.html"
  Delete "$INSTDIR\launcher.html"
  Delete "$INSTDIR\launcher.js"
  Delete "$INSTDIR\app-shim.js"
  Delete "$INSTDIR\background.js"
  Delete "$INSTDIR\icon-16.png"
  Delete "$INSTDIR\icon-48.png"
  Delete "$INSTDIR\icon-128.png"
  Delete "$INSTDIR\VERSION"

  ; Preserva a estrutura exigida pelo manifest.json:
  ; manifest.json na raiz + pastas app/, src/, icons/
  SetOutPath "$INSTDIR"
  File "stage\manifest.json"

  SetOutPath "$INSTDIR\app"
  File /r "stage\app\*"

  SetOutPath "$INSTDIR\src"
  File /r "stage\src\*"

  SetOutPath "$INSTDIR\icons"
  File /r "stage\icons\*"

  ; Copia o caminho para a área de transferência (cole com Ctrl+V no diálogo "Carregar sem compactação")
  DetailPrint "Copiando o caminho da extensão para a área de transferência..."
  nsExec::ExecToLog 'powershell -NoProfile -Command "Set-Clipboard -Value '$INSTDIR'"'
SectionEnd

Section "Abrir no Navegador" SecOpen
  DetailPrint "Abrindo páginas de extensões dos navegadores instalados..."
  ; Chrome
  IfFileExists "$PROGRAMFILES\Google\Chrome\Application\chrome.exe" 0 +2
    Exec '"$PROGRAMFILES\Google\Chrome\Application\chrome.exe" chrome://extensions/'
  IfFileExists "$PROGRAMFILES(X86)\Google\Chrome\Application\chrome.exe" 0 +2
    Exec '"$PROGRAMFILES(X86)\Google\Chrome\Application\chrome.exe" chrome://extensions/'
  IfFileExists "$LOCALAPPDATA\Google\Chrome\Application\chrome.exe" 0 +2
    Exec '"$LOCALAPPDATA\Google\Chrome\Application\chrome.exe" chrome://extensions/'
  ; Edge
  IfFileExists "$PROGRAMFILES(X86)\Microsoft\Edge\Application\msedge.exe" 0 +2
    Exec '"$PROGRAMFILES(X86)\Microsoft\Edge\Application\msedge.exe" edge://extensions/'
  IfFileExists "$PROGRAMFILES\Microsoft\Edge\Application\msedge.exe" 0 +2
    Exec '"$PROGRAMFILES\Microsoft\Edge\Application\msedge.exe" edge://extensions/'
  ; Brave
  IfFileExists "$PROGRAMFILES\BraveSoftware\Brave-Browser\Application\brave.exe" 0 +2
    Exec '"$PROGRAMFILES\BraveSoftware\Brave-Browser\Application\brave.exe" brave://extensions/'
  IfFileExists "$LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe" 0 +2
    Exec '"$LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe" brave://extensions/'
SectionEnd

Function .onInstSuccess
  MessageBox MB_OK|MB_ICONINFORMATION "Extensão extraída para:$\r$\n$INSTDIR$\r$\n$\r$\nO caminho já está na área de transferência (Ctrl+V).$\r$\n$\r$\nChrome / Edge / Brave:$\r$\n1) Ative 'Modo do desenvolvedor' (canto superior direito)$\r$\n2) Clique em 'Carregar sem compactação' / 'Carregar descompactada'$\r$\n3) Pressione Ctrl+V e confirme$\r$\n$\r$\nFirefox: use o arquivo .xpi ou about:debugging."
FunctionEnd

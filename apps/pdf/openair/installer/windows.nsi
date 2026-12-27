; The Windows setup file of every TheOpenAir app. Made on Linux with makensis, see build-windows.sh.
; Installs for the person who runs it: no administrator, nothing outside their own folders.
Unicode true
!include MUI2.nsh
!include x64.nsh
!include WinVer.nsh
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${ID}"
Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\TheOpenAir\${SLUG}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "by Timidlly"
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "${NAME}"
VIAddVersionKey CompanyName "Timidlly"
VIAddVersionKey FileDescription "${NAME} setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey LegalCopyright "Copyright 2026 Timidlly"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Open ${NAME} now"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
!ifdef EXTRA
  !include "${EXTRA}"
!endif

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK "${NAME} needs a 64-bit Windows." /SD IDOK
    Abort
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_OK "${NAME} needs Windows 10 or 11." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

!macro CLOSEAPP
  nsExec::Exec 'taskkill /IM "${EXE}" /T /F'
  Pop $0
  Sleep 800
!macroend

Section
  IfFileExists "$INSTDIR\${EXE}" 0 fresh
  MessageBox MB_OKCANCEL "${NAME} will close if it is open, then the new version goes in. Your files and settings stay." /SD IDOK IDOK +2
  Abort
  !insertmacro CLOSEAPP
  RMDir /r "$LOCALAPPDATA\Programs\TheOpenAir\${SLUG}"
fresh:
  SetOutPath "$INSTDIR"
  File /r "${FOLDER}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\${EXE}"
  CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${KEY}" DisplayName "${NAME}"
  WriteRegStr HKCU "${KEY}" DisplayVersion "${VERSION}"
  WriteRegStr HKCU "${KEY}" Publisher "Timidlly"
  WriteRegStr HKCU "${KEY}" DisplayIcon '"$INSTDIR\${EXE}"'
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" QuietUninstallString '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" EstimatedSize ${SIZE}
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
  !ifmacrodef EXTRA_INSTALL
    !insertmacro EXTRA_INSTALL
  !endif
SectionEnd

Section Uninstall
  !insertmacro CLOSEAPP
  !ifmacrodef EXTRA_REMOVE
    !insertmacro EXTRA_REMOVE
  !endif
  Delete "$SMPROGRAMS\${NAME}.lnk"
  Delete "$DESKTOP\${NAME}.lnk"
  RMDir /r "$PROFILE\.config\openair-hub\apps\${SLUG}"
  DeleteRegKey HKCU "${KEY}"
  SetOutPath "$TEMP"
  RMDir /r "$LOCALAPPDATA\Programs\TheOpenAir\${SLUG}"
SectionEnd

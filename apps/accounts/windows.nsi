; Makes the Windows installer from the folder windows.sh makes:  sh installer.sh <out>
; Installs for this person only, so Windows doesn't ask for an administrator. Nothing else on the computer changes.
Unicode true
!include MUI2.nsh
!include FileFunc.nsh
Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${NAME}"
InstallDirRegKey HKCU "Software\Timidlly\${SLUG}" "folder"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "by Timidlly"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "CompanyName" "Timidlly"
VIAddVersionKey "FileDescription" "${NAME} installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Timidlly"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "${NAME}"
!define MUI_WELCOMEPAGE_TEXT "by Timidlly$\r$\n$\r$\n${ABOUT}$\r$\n$\r$\nIt installs for you only and needs no administrator."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${NAME}.exe"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\com.timidlly.openair.${SLUG}"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!macro CloseApp
  again:
  ClearErrors
  IfFileExists "$INSTDIR\${NAME}.exe" 0 free
  FileOpen $0 "$INSTDIR\${NAME}.exe" a
  IfErrors 0 closed
  MessageBox MB_RETRYCANCEL|MB_ICONINFORMATION "Please close ${NAME}, then press Retry." /SD IDCANCEL IDRETRY again
  Abort
  closed:
  FileClose $0
  free:
!macroend

Section "Install"
  !insertmacro CloseApp
  SetOutPath "$INSTDIR"
  ; an older version: take its files away first (only inside a folder this installer made)
  IfFileExists "$INSTDIR\Uninstall.exe" 0 fresh
    RMDir /r "$INSTDIR\resources"
    RMDir /r "$INSTDIR\locales"
  fresh:
  File /r "${FOLDER}/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\${NAME}.exe"
  CreateShortCut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${NAME}.exe"
  WriteRegStr HKCU "Software\Timidlly\${SLUG}" "folder" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Timidlly"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\${NAME}.exe"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${UNKEY}" "EstimatedSize" "$0"
  ; "Open with" shows the app for the files it knows. It never takes over what opens them now.
  WriteRegStr HKCU "Software\Classes\Applications\${NAME}.exe" "FriendlyAppName" "${NAME}"
  WriteRegStr HKCU "Software\Classes\Applications\${NAME}.exe\shell\open\command" "" '"$INSTDIR\${NAME}.exe" "%1"'
  !include "${TYPES}"
SectionEnd

Section "Uninstall"
  !insertmacro CloseApp
  ; the app's own files only: anything else someone put in the folder stays
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  !include "${REMOVE}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${NAME}.lnk"
  Delete "$DESKTOP\${NAME}.lnk"
  RMDir /r "$PROFILE\.config\openair-hub\apps\${SLUG}"
  ; the books in Documents are never touched
  DeleteRegKey HKCU "${UNKEY}"
  DeleteRegKey HKCU "Software\Timidlly\${SLUG}"
  DeleteRegKey HKCU "Software\Classes\Applications\${NAME}.exe"
SectionEnd

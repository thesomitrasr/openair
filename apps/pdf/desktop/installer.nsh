; Extra steps for the family's setup file: PDF files list this app under "Open with", and it has a place in Settings > Default apps.
!macro EXTRA_INSTALL
  WriteRegStr HKCU "Software\Classes\${NAME} file" "" "PDF document"
  WriteRegStr HKCU "Software\Classes\${NAME} file\DefaultIcon" "" '"$INSTDIR\${EXE}",0'
  WriteRegStr HKCU "Software\Classes\${NAME} file\shell\open" "" "Open with ${NAME}"
  WriteRegStr HKCU "Software\Classes\${NAME} file\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKCU "Software\Classes\.pdf\OpenWithProgids" "${NAME} file" ""
  WriteRegStr HKCU "Software\Timidlly\${NAME}\Capabilities" "ApplicationName" "${NAME}"
  WriteRegStr HKCU "Software\Timidlly\${NAME}\Capabilities" "ApplicationDescription" "Edit, fill in, sign and seal PDFs on this computer."
  WriteRegStr HKCU "Software\Timidlly\${NAME}\Capabilities\FileAssociations" ".pdf" "${NAME} file"
  WriteRegStr HKCU "Software\RegisteredApplications" "${NAME}" "Software\Timidlly\${NAME}\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend
!macro EXTRA_REMOVE
  DeleteRegKey HKCU "Software\Classes\${NAME} file"
  DeleteRegValue HKCU "Software\Classes\.pdf\OpenWithProgids" "${NAME} file"
  DeleteRegKey HKCU "Software\Timidlly\${NAME}"
  DeleteRegValue HKCU "Software\RegisteredApplications" "${NAME}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

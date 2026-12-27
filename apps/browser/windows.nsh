; Lets Windows list the browser under Settings, Default apps. It never makes itself the default.
!define CLIENT "Software\Clients\StartMenuInternet\TheOpenAirBrowser"
!macro EXTRA_INSTALL
  WriteRegStr HKCU "Software\Classes\TheOpenAirBrowserPage" "" "Web page"
  WriteRegStr HKCU "Software\Classes\TheOpenAirBrowserPage\DefaultIcon" "" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "Software\Classes\TheOpenAirBrowserPage\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKCU "${CLIENT}" "" "${NAME}"
  WriteRegStr HKCU "${CLIENT}\DefaultIcon" "" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "${CLIENT}\shell\open\command" "" '"$INSTDIR\${EXE}"'
  WriteRegStr HKCU "${CLIENT}\Capabilities" ApplicationName "${NAME}"
  WriteRegStr HKCU "${CLIENT}\Capabilities" ApplicationDescription "No tracking until you allow it, with AI built in"
  WriteRegStr HKCU "${CLIENT}\Capabilities" ApplicationIcon "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "${CLIENT}\Capabilities\URLAssociations" http TheOpenAirBrowserPage
  WriteRegStr HKCU "${CLIENT}\Capabilities\URLAssociations" https TheOpenAirBrowserPage
  WriteRegStr HKCU "Software\RegisteredApplications" "TheOpenAir Browser" "${CLIENT}\Capabilities"
!macroend
!macro EXTRA_REMOVE
  DeleteRegValue HKCU "Software\RegisteredApplications" "TheOpenAir Browser"
  DeleteRegKey HKCU "${CLIENT}"
  DeleteRegKey HKCU "Software\Classes\TheOpenAirBrowserPage"
!macroend

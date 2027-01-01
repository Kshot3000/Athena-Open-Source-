; SETUP-LOOK-1: the first and the last page in Athena's own words. Tauri reads this
; file before it sets up its pages, and each text is used by the page it is for.
!define MUI_WELCOMEPAGE_TITLE "Welcome to Athena"
!define MUI_WELCOMEPAGE_TEXT "This puts Athena on your PC. You need no account.$\r$\n$\r$\nWhen you open her for the first time, she shows you what she still needs and how big it is, and downloads it when you say so. After that she answers without the internet.$\r$\n$\r$\n$_CLICK"
!define MUI_FINISHPAGE_TITLE "Athena is on your PC"
!define MUI_FINISHPAGE_TEXT "Open her, and she shows you around.$\r$\n$\r$\nIn the Start menu she is called Athena Aegis Systems."
!define MUI_FINISHPAGE_RUN_TEXT "Open Athena now"

; BUNDLE-1: the full download is this installer with a folder beside it,
; "athena-files", that holds everything Athena would otherwise fetch.
; Without that folder (an update, or the small installer) nothing here runs.

; Before Tauri's own WebView2 step, which then finds it already installed.
Section "-WebView2 from this download"
  IfFileExists "$EXEDIR\athena-files\webview2\*.exe" 0 have_webview2
  ReadRegStr $R0 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  StrCmp $R0 "" 0 have_webview2
  ReadRegStr $R0 HKCU "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  StrCmp $R0 "" 0 have_webview2
  DetailPrint "Adding Microsoft WebView2, which draws Athena's window..."
  ExecWait '"$EXEDIR\athena-files\webview2\MicrosoftEdgeWebView2RuntimeInstallerX64.exe" /silent /install'
  have_webview2:
SectionEnd

!macro NSIS_HOOK_POSTINSTALL
  IfFileExists "$EXEDIR\athena-files\packs.txt" 0 packs_done
  ; Each pack is two lines: its id, then its name.
  StrCpy $R3 ""
  FileOpen $R0 "$EXEDIR\athena-files\packs.txt" r
  next_pack:
    ClearErrors
    FileRead $R0 $R1
    FileRead $R0 $R2
    IfErrors all_packs
    StrCpy $R1 $R1 -2
    StrCpy $R2 $R2 -2
    DetailPrint "Adding $R2. This can take a few minutes..."
    ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --add-files "$EXEDIR\athena-files" $R1' $R4
    IntCmp $R4 0 next_pack
    StrCpy $R3 "$R3$\n$R2"
    Goto next_pack
  all_packs:
  FileClose $R0
  StrCmp $R3 "" packs_done
  DetailPrint "Not added:$R3"
  MessageBox MB_ICONEXCLAMATION|MB_OK "Athena is installed, but these parts could not be added:$R3$\n$\nCheck that this drive has 5 GB free and run this installer again, or let Athena download them when she opens." /SD IDOK
  packs_done:
!macroend

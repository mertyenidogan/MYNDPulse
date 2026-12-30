; MYND Eskiz kurulumu: yönetici izni istemez, yalnız bu kullanıcıya kurar. Yeni sürüm eskisinin üstüne kurulur; çizimlere dokunmaz.
Unicode true
!include MUI2.nsh
!include FileFunc.nsh
Name "MYND Eskiz"
OutFile "${CIKTI}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\MYND Eskiz"
SetCompressor /SOLID lzma
ManifestDPIAware true
BrandingText "MYND Eskiz ${SURUM}"
VIProductVersion "${SURUM}.0"
VIAddVersionKey "ProductName" "MYND Eskiz"
VIAddVersionKey "FileDescription" "MYND Eskiz kurulumu"
VIAddVersionKey "CompanyName" "MYND"
VIAddVersionKey "FileVersion" "${SURUM}"
VIAddVersionKey "LegalCopyright" "MYND"
!define MUI_ICON "${SIMGE}"
!define MUI_UNICON "${SIMGE}"
!define KAYIT "Software\Microsoft\Windows\CurrentVersion\Uninstall\MYND Eskiz"
!define EXE "MYND Eskiz.exe"
!define MUI_FINISHPAGE_TITLE "MYND Eskiz kuruldu"
!define MUI_FINISHPAGE_TEXT "Masaüstündeki MYND Eskiz simgesinden açabilirsin."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "MYND Eskiz’i şimdi aç"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Turkish"

; Açıksa düzgünce kapanmasını ister (son çizgi kaydedilir), kapanana dek bekler. Pencere açıkken Local\MyndEskiz kilidi durur.
; Claude ve ChatGPT aynı .exe'yi arka planda, penceresiz çalıştırır; onlar kapatılmaz: çalışan dosya kenara adlandırılır, yenisi yerine konur
!macro Kapat un
Function ${un}Kapat
  StrCpy $1 0
  bak:
    System::Call 'kernel32::OpenMutex(i 0x100000, i 0, t "Local\MyndEskiz") p .r0'
    StrCmp $0 0 kapali
    System::Call 'kernel32::CloseHandle(p r0)'
    nsExec::Exec 'taskkill /IM "${EXE}"'
    Pop $0
    Sleep 700
    IntOp $1 $1 + 1
    IntCmp $1 12 0 bak 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "MYND Eskiz açık. Kapatıp yeniden dene." /SD IDCANCEL IDRETRY yine
    Abort
  yine:
    StrCpy $1 0
    Goto bak
  kapali: ; kilit bırakıldıktan sonra süreç bir an daha yaşar; dört saniye beklenir
    Delete "$INSTDIR\*.eski"
    IfFileExists "$INSTDIR\${EXE}" 0 tamam
    StrCpy $1 0
  dene:
    ClearErrors
    Delete "$INSTDIR\${EXE}"
    IfErrors 0 tamam
    Sleep 500
    IntOp $1 $1 + 1
    IntCmp $1 8 0 dene 0
    System::Call 'kernel32::GetTickCount() i .r0'
    ClearErrors
    Rename "$INSTDIR\${EXE}" "$INSTDIR\$0.eski"
    IfErrors 0 tamam
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "MYND Eskiz dosyaları kullanımda. Claude ve ChatGPT’yi kapatıp yeniden dene." /SD IDCANCEL IDRETRY kapali
    Abort
  tamam:
FunctionEnd
!macroend
!insertmacro Kapat ""
!insertmacro Kapat "un."

Section
  Call Kapat
  RMDir /r "$INSTDIR\www"
  SetOutPath "$INSTDIR"
  File /r "${KAYNAK}/*"
  WriteUninstaller "$INSTDIR\Kaldir.exe"
  CreateShortcut "$SMPROGRAMS\MYND Eskiz.lnk" "$INSTDIR\${EXE}"
  CreateShortcut "$DESKTOP\MYND Eskiz.lnk" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${KAYIT}" "DisplayName" "MYND Eskiz"
  WriteRegStr HKCU "${KAYIT}" "DisplayVersion" "${SURUM}"
  WriteRegStr HKCU "${KAYIT}" "Publisher" "MYND"
  WriteRegStr HKCU "${KAYIT}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${KAYIT}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KAYIT}" "UninstallString" '"$INSTDIR\Kaldir.exe"'
  WriteRegStr HKCU "${KAYIT}" "QuietUninstallString" '"$INSTDIR\Kaldir.exe" /S'
  WriteRegDWORD HKCU "${KAYIT}" "NoModify" 1
  WriteRegDWORD HKCU "${KAYIT}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${KAYIT}" "EstimatedSize" "$0"
  ; “Birlikte aç” listesinde görünsün
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".json" ""
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".dxf" ""
SectionEnd

Section "Uninstall"
  ExecWait '"$INSTDIR\${EXE}" --birak' ; ChatGPT'nin ayarında, artık olmayan programı arayan bölüm kalmasın
  Call un.Kapat
  nsExec::Exec 'taskkill /F /IM "${EXE}"' ; Claude ve ChatGPT'nin arka planda çalıştırdıkları
  Pop $0
  StrCpy $1 0
  biter:
  Sleep 300
  ClearErrors
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\*.eski"
  IfErrors 0 bitti
  IntOp $1 $1 + 1
  IntCmp $1 10 0 biter 0
  bitti:
  Delete "$INSTDIR\araclar.json"
  Delete "$INSTDIR\MYND-Eskiz.mcpb"
  RMDir /r "$INSTDIR\www"
  RMDir /r "$INSTDIR\runtimes"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\${EXE}.config"
  Delete "$INSTDIR\Kaldir.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\MYND Eskiz.lnk"
  Delete "$DESKTOP\MYND Eskiz.lnk"
  DeleteRegKey HKCU "${KAYIT}"
  DeleteRegKey HKCU "Software\Classes\Applications\${EXE}"
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON1 "Bu bilgisayardaki çizimlerin saklansın mı?$\r$\n$\r$\nEvet: MYND Eskiz’i yeniden kurunca geri gelir.$\r$\nHayır: bu bilgisayardaki çizimler silinir." /SD IDYES IDYES sakla
  RMDir /r "$LOCALAPPDATA\MYND Eskiz"
  sakla:
SectionEnd

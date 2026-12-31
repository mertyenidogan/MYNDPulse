; MYND Raf kurulumu: yönetici izni istemez, yalnız bu kullanıcıya kurar. Yeni sürüm eskisinin üstüne kurulur, ayarlar ve taşıma günlüğü kalır.
Unicode true
!include MUI2.nsh
!include FileFunc.nsh
Name "MYND Raf"
OutFile "${CIKTI}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\MYND Raf"
SetCompressor /SOLID lzma
ManifestDPIAware true
BrandingText "MYND Raf ${SURUM}"
VIProductVersion "${SURUM}.0"
VIAddVersionKey "ProductName" "MYND Raf"
VIAddVersionKey "FileDescription" "MYND Raf kurulumu"
VIAddVersionKey "CompanyName" "MYND"
VIAddVersionKey "FileVersion" "${SURUM}"
VIAddVersionKey "LegalCopyright" "MYND"
!define MUI_ICON "${SIMGE}"
!define MUI_UNICON "${SIMGE}"
!define KAYIT "Software\Microsoft\Windows\CurrentVersion\Uninstall\MYND Raf"
!define BASLAT "Software\Microsoft\Windows\CurrentVersion\Run"
!define EXE "MYND Raf.exe"
!define MUI_FINISHPAGE_TITLE "MYND Raf kuruldu"
!define MUI_FINISHPAGE_TEXT "Raf ekranın sol üstünde açılır. Başlığından tutup istediğin yere taşıyabilirsin."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Raf’ı şimdi aç"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Bilgisayar açılınca kendiliğinden başlasın"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION Baslat
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Turkish"

Function Baslat
  WriteRegStr HKCU "${BASLAT}" "MYND Raf" '"$INSTDIR\${EXE}"'
FunctionEnd

; Raf açıksa kapanmasını ister, kapanana dek bekler (açıkken Local\MyndRaf kilidi durur)
!macro Kapat un
Function ${un}Kapat
  StrCpy $1 0
  bak:
    System::Call 'kernel32::OpenMutex(i 0x100000, i 0, t "Local\MyndRaf") p .r0'
    StrCmp $0 0 kapali
    System::Call 'kernel32::CloseHandle(p r0)'
    System::Call 'kernel32::OpenEvent(i 2, i 0, t "Local\MyndRaf.Kapat") p .r0'
    StrCmp $0 0 +3
    System::Call 'kernel32::SetEvent(p r0)'
    System::Call 'kernel32::CloseHandle(p r0)'
    Sleep 700
    IntOp $1 $1 + 1
    IntCmp $1 8 0 bak 0
    IntCmp $1 9 0 0 sor
    nsExec::Exec 'taskkill /F /IM "${EXE}"' ; yanıt vermiyorsa: yarım kalan kopya bir sonraki açılışta temizlenir, asıl dosyalar yerinde kalır
    Pop $0
    Sleep 700
    IntOp $1 $1 + 1
    Goto bak
  sor:
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "MYND Raf açık. Saatin yanındaki simgesinden kapatıp yeniden dene." /SD IDCANCEL IDRETRY yine
    Abort
  yine:
    StrCpy $1 0
    Goto bak
  kapali:
    StrCpy $1 0
  dene: ; kilit bırakıldıktan sonra süreç bir an daha yaşar
    IfFileExists "$INSTDIR\${EXE}" 0 tamam
    ClearErrors
    Delete "$INSTDIR\${EXE}"
    IfErrors 0 tamam
    Sleep 500
    IntOp $1 $1 + 1
    IntCmp $1 12 0 dene 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "MYND Raf dosyaları kullanımda. Biraz sonra yeniden dene." /SD IDCANCEL IDRETRY kapali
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
  CreateShortcut "$SMPROGRAMS\MYND Raf.lnk" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${KAYIT}" "DisplayName" "MYND Raf"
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
SectionEnd

Section "Uninstall"
  ; Masaüstü simgeleri gizli kaldıysa geri gelir; program silinmeden önce çağrılır
  nsExec::Exec '"$INSTDIR\${EXE}" --ikonlari-goster'
  Pop $0
  Call un.Kapat
  RMDir /r "$INSTDIR\www"
  RMDir /r "$INSTDIR\runtimes"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\${EXE}.config"
  Delete "$INSTDIR\Kaldir.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\MYND Raf.lnk"
  DeleteRegKey HKCU "${KAYIT}"
  DeleteRegValue HKCU "${BASLAT}" "MYND Raf"
  ; Ayarlar silinir. Taşıma günlüğü (gunluk.jsonl) kalır: hangi dosyanın nereye gittiği ondan okunur
  RMDir /r "$LOCALAPPDATA\MYND Raf\veri"
  Delete "$LOCALAPPDATA\MYND Raf\ayar.json"
  Delete "$LOCALAPPDATA\MYND Raf\bakis.json"
  Delete "$LOCALAPPDATA\MYND Raf\hata.txt"
  RMDir "$LOCALAPPDATA\MYND Raf\yarim"
  RMDir "$LOCALAPPDATA\MYND Raf"
SectionEnd

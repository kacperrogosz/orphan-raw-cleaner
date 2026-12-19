; Orphan Raw Cleaner installer: always install for the current user only.
; This hides the "for all users / only for me" page, so the installer never asks for an admin password.
; (electron-builder includes build/installer.nsh automatically; decided 2026-12-18.)
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

# FlexiMix Vibe Coding Kit

## Cara pakai
1. Ekstrak zip, lalu di VS Code pilih **File > Open Folder** pada folder `flexidose-vibe-kit`.
2. Siapkan asisten AI: GitHub Copilot atau Claude Code.
3. Di chat mode **Agent**, ketik `/phase-01-setup`.
4. Baca rencana AI, setujui, uji hasilnya, lalu commit.
5. Buka chat baru dan lanjutkan fase berikutnya sampai `/phase-13-release`.

## Isi
| File | Fungsi |
|---|---|
| `AGENTS.md` | Aturan utama proyek (Claude Code membacanya lewat `CLAUDE.md`) |
| `docs/` | Referensi yang dibaca AI sesuai kebutuhan |
| `.claude/skills/` | Perintah per fase, terbaca Copilot dan Claude Code |
| `src-tauri/migrations/` | Skema database awal |
| `samples/` | Data uji sintetis |

## Sebelum fase 6, 7, 8, dan 10
Jawab `docs/OPEN_QUESTIONS.md` memakai file asli dari perangkat. Pada contoh data, selisih totaliser = 67 = TT Comp, padahal Preset = 100. Arti kolom ini harus dipastikan.

## Kalau `/phase-...` tidak muncul
Perbarui VS Code, atau tulis: "Ikuti .claude/skills/phase-01-setup/SKILL.md".

## Tips
- Satu fase, satu sesi chat.
- Jangan setujui perintah terminal yang belum Anda pahami; minta penjelasan dulu.
- Jika error, tempel pesan lengkapnya dan minta AI mencari akar masalah sebelum mengubah kode.

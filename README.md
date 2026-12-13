# Nuo (бывшая Lumora)

Социальная сеть Nuo. Сайт: https://lumora-dnx15.vercel.app

- `index.html` — приложение целиком.
- `build.sh` — сборка для Vercel (Build Command `sh build.sh`, Output Directory `dist`, Install Command `true`): применяет `fix.js`, скачивает supabase-js, добавляет файлы приложения из `pwa/` и рисует превью `og.png` (`og.py`).
- `supabase/` — функция рассылки уведомлений `push` и SQL-изменения базы.

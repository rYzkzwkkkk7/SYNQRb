# SYNQR 1.0 — один QR, вся запись

React + TypeScript + Vite + Tailwind + Supabase + Telegram Mini App. Всё бесплатно, всё делается с телефона через браузер.

## Что работает
- Демо-режим без настроек: каталог, поиск, категории, страница бизнеса с QR, запись без пересечений, кабинет предпринимателя, профиль клиента, админ-панель. Данные хранятся только в браузере.
- Демо-аккаунты: `biz@synqr.demo / demo123` (предприниматель), `admin@synqr.demo / admin123` (админ). Они есть только в демо-режиме.
- Вход, регистрация, выход и восстановление пароля через Supabase (после подключения).
- Telegram: определение запуска, expand, тема, кнопка «Назад».

## Что пока не подключено
- Основные данные приложения читаются и синхронизируются с Supabase: профили, бизнесы, услуги, сотрудники, записи, отзывы, избранное, уведомления, тарифы, акции и SYNQRE-модули. Для работы нужны актуальные таблицы и функции из последней миграции базы.
- Проверка Telegram `initData` на сервере (нужна Supabase Edge Function с токеном бота).
- Специалисты, управление категориями в админке, отзывы, интерфейс тарифов (таблицы в схеме есть).

## 1. Supabase
1. supabase.com → войдите
2.
3. через Google/GitHub → New project.
4. SQL Editor → New query → вставьте весь `supabase/schema.sql` → Run.
5. Project Settings → API: скопируйте Project URL и anon public key (не service_role!).
6. Authentication → URL Configuration: в Site URL укажите адрес вашего сайта после публикации.
7. Администратор: выполните два SQL-запроса из конца `schema.sql`, подставив свой email.

## 2. Код на GitHub (с Android)
1. github.com → New repository (Public) → название `synqr`.
2. «creating a new file»: в поле имени введите `package.json`, вставьте содержимое, Commit. Повторите для каждого файла. Для папок вводите путь с `/`: `src/App.tsx`, `src/main.tsx`, `src/index.css`, `supabase/schema.sql`.
3. Файлы: `package.json`, `vite.config.ts`, `index.html`, `.env.example`, `src/*`, `supabase/schema.sql`, `README.md`.

## 3. Публикация
1. dash.cloudflare.com → Workers & Pages → Create → Pages → Connect to Git → выберите репозиторий (Netlify и Vercel подходят так же).
2. Build command: `npm run build`, output directory: `dist`.
3. Environment variables: `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY`. Без них сайт работает в демо-режиме.
4. После сборки получите адрес `https://...pages.dev`. Если сборка упала, откройте лог и пришлите мне ошибку.

## 4. Telegram Mini App
1. В Telegram откройте @BotFather → `/newbot` → получите токен. Токен никому не показывайте и не вставляйте в код сайта.
2. `/newapp` (или Bot Settings → Menu Button) → укажите https-адрес сайта.
3. Откройте бота в Telegram — SYNQR запустится внутри.
4. Для входа через Telegram нужна серверная проверка `initData` (Supabase Edge Function с токеном в Secrets). В этой версии её нет.

## Дальше
Подключить чтение и запись бизнесов, услуг и записей к Supabase, затем Edge Function для Telegram, затем специалисты и категории в админке.


## Проверка сборки

GitHub Actions автоматически выполняет `npm install` и `npm run build` при изменениях в основной и рабочих ветках. Изменения в `fix/audit-2026-11-30` проверены: production-сборка прошла успешно.

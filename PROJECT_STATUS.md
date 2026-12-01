# SYNQR — технический статус

Дата аудита: 2026-12-01.

## Производственная версия
- Репозиторий: `rYzkzwkkkk7/SYNQRb`
- Production branch: `main`
- Production merge commit: `ae8abdab6ec8378e5b53572d0f94d837238e53f6`
- Cloudflare deploy run: `46662245157` — успешно завершён.
- Worker endpoint: `https://worker.kirill5mk25.workers.dev`
- Source restore branch: `backup/pre-redesign-2026-12-01-final`. Это резервная копия исходников, не полный backup Supabase.

## Текущая работа
- PR #10: NEXUS, SYNAME, переписка поддержки, ручной запрос тарифа в Telegram, переключение между принадлежащими пользователю бизнесами и исправление перенаправления workers.dev.
- Branch: `work/full-product-2026-12-01`.
- Supabase additive migrations applied: `nexus_and_support`, `nexus_support_guards`, `rework_tariffs`.
- Ветка проходит CI: TypeScript, npm audit, Vite build и Cloudflare Worker dry-run. Следующий контроль — последняя ревизия ветки и production deploy после merge.

## База данных
- Проект Supabase: `bcneflgeixaplpogdsme`, регион eu-west-1.
- Новые таблицы: `member_profiles`, `nexus_links`, `business_groups`, `business_group_members`, `feedback_messages`.
- RLS включён на всех новых таблицах. Политики разделяют публичные профили, владельцев, участников связей, владельцев групп и уполномоченных сотрудников поддержки.
- Существующие бизнесы, записи и профили не удалялись.
- Обновлены стартовые лимиты и цены тарифов: FREE 0 ₽, START 299 ₽, PRO 699 ₽, BUSINESS 1 490 ₽.

## Безопасность — известные замечания
- Supabase Security Advisor продолжает показывать предупреждения для SECURITY DEFINER RPC. Проверенные функции административных действий используют `has_perm(...)`/проверки владельца; пользовательские RPC проверяют текущего пользователя и его объект. `public_busy()` и `track_view()` доступны анонимно намеренно: первая возвращает только занятые интервалы для опубликованных бизнесов, вторая регистрирует просмотр страницы.
- Leaked Password Protection выключена в настройках Supabase Auth. Её нужно включить в панели Supabase; доступного инструмента для изменения этой настройки в текущем подключении нет.
- Новые таблицы не выдают клиентам service-role доступ; секреты не добавлялись в frontend.

## Что пока нельзя считать готовым
- Автоматическая оплата тарифов, возвраты и удержание предоплаты не подключены. Telegram — только ручной запрос тарифа; Secure Booking остаётся неактивным до интеграции платёжного провайдера.
- Проверка Telegram Mini App initData на сервере и привязка Telegram-аккаунта требуют завершения.
- Загрузка изображений через Supabase Storage и аудит Storage policies требуют отдельной проверки.
- CLUSTER сейчас поддерживает группы, приглашения и подтверждение участия. Полное делегирование прав менеджерам и единое переключение/управление всеми компаниями группы ещё не завершены.
- Домен `synqr.ru` куплен, но подключение DNS/Workers Custom Domain в Cloudflare не подтверждено. Пока нужно сохранять доступ к workers.dev.
- Внешнее end-to-end тестирование всех пользовательских сценариев на реальных аккаунтах и телефонах ещё не проведено.

## Правила безопасного релиза
1. Не заменять схему базы старым `schema.sql`.
2. Не удалять данные и таблицы ради упрощения.
3. Любые новые таблицы — с RLS и проверкой владельца/роли.
4. Не включать реальные денежные операции без платёжного провайдера, проверенных возвратов и юридически корректной модели.
5. Не объявлять продукт полностью готовым только по успешной сборке.

## Дополнительное усиление безопасности — 2026-12-01
- PR #11 merged into main: booking event history is visible only to the booking client, business members, or authorized analytics staff.
- CLUSTER membership rows are no longer readable by every authenticated user; access is limited to the group owner or owner of the business represented by the row.
- Supabase Storage bucket `media` has an owner-folder-scoped UPDATE policy.
- Public availability RPC now returns a deterministic anonymized slot ID instead of the real booking UUID; only business/employee IDs and occupied time ranges remain exposed for slot calculation.
- SYNAME profile editor now supports direct avatar and cover uploads through Supabase Storage.
- GitHub Actions PR checks on PR #11: dependency audit, TypeScript, Vite build, and Cloudflare Worker dry-run all passed.
- Supabase policy verification confirmed the updated policies are active.
- Remaining external/manual checks: Supabase Auth leaked-password protection is still disabled; the current connector cannot change this Auth dashboard setting. Real-account end-to-end tests still require controlled client and business test accounts and interactive browser access. Telegram Mini App/server-side integration is explicitly outside this work scope. Payments remain disabled until a compliant provider and payout/refund model are connected.

## Исправление логики записи — 2026-12-01
- PR #12 merged: свободные слоты учитывают как записи с выбранным сотрудником, так и записи без выбранного сотрудника.
- Database trigger now serializes booking writes per business and rejects overlapping intervals when the same employee is selected or either booking has no employee.
- Re-activating a cancelled/rejected booking re-runs the overlap and service checks.
- Matching migration files now use the same version IDs recorded by Supabase migration history for the three latest hardening migrations.
- CI on PR #12: TypeScript, dependency audit, Vite build, and Worker dry-run passed.
- Still not a complete end-to-end booking test: interactive client/business account testing and local-time business-hours enforcement require a browser test environment and a per-business timezone field.

## CLUSTER и загрузка медиа — 2026-12-01
- PR #13 merged: CLUSTER now supports staff invitations by public SYNAME, invitation acceptance, manager/viewer roles, role changes, and removal.
- Managers can invite or remove businesses after the invited business owner accepts; viewers can inspect the group only.
- CLUSTER roles do not grant access to the underlying businesses' bookings, customers, finances, or settings.
- In-app notifications are created for staff/business invitations and invitation decisions; the inbox now displays notification details.
- Group owners cannot be removed from their own CLUSTER by delegated managers.
- Direct image uploads are available for SYNAME avatar/cover, business logo/cover, employee photos, and promotion images. Images are validated, cropped and converted to WebP before upload.
- Existing images are not physically deleted until a safe post-save cleanup mechanism exists; clearing/replacing an image does not break the currently saved profile if the form is cancelled.
- PR #13 CI: dependency audit, TypeScript, Vite build, and Worker dry-run passed.

## Серверные ограничения тарифов и публичная доступность — 2026-12-01
- PR #14 merged: FREE/START/PRO/BUSINESS limits for services, employees, and promotions are now enforced by database triggers, not only by the UI.
- Quota checks use the active subscription plan, expiry date, and extra promotion slots; advisory locks prevent simultaneous inserts from exceeding a limit.
- Trigger helper execution is revoked from anon/authenticated roles.
- Public availability no longer uses an exposed SECURITY DEFINER RPC or a SECURITY DEFINER view. A restricted cache table exposes only synthetic slot IDs, business/employee IDs, and occupied time ranges; write access is trigger-only.
- Supabase Security Advisor reports no critical security findings after replacing the view. Remaining warnings include the intentional public page-view counter and Auth leaked-password protection, which still requires a dashboard setting.
- PR #14 CI: dependency audit, TypeScript, Vite build, and Worker dry-run passed.


## Три аккаунта владельца для тестирования — 2026-12-02
- В админ-панели OWNER есть вкладка «Аккаунты» с тремя отдельными профилями: основной владелец, обычный клиент и обычный предприниматель.
- Тестовые CLIENT/BUSINESS учётные записи создаются автоматически при первом переключении; их email привязаны к ID владельца, чтобы разные владельцы не пересекались.
- Защищённая Edge Function `owner-test-accounts` требует валидный Supabase JWT и проверяет `profiles.role = OWNER`. Функция создаёт/обновляет тестовые auth-пользователи, подтверждает их обычную роль, удаляет административные разрешения и возвращает временный пароль только владельцу.
- Service-role key остаётся только на сервере. RPC `create_owner_test_business(uuid)` доступна только `service_role`; она создаёт отдельную тестовую карточку, услугу, специалиста и активную подписку FREE. Карточка помечена как тестовая в названии, не верифицирована.
- В интерфейсе можно переключаться напрямую CLIENT ↔ BUSINESS и возвращаться в OWNER. Исходная сессия владельца хранится в `sessionStorage` текущей вкладки, поэтому переживает обновление страницы, но не переносится в другие вкладки/браузеры. При выходе временная сохранённая сессия очищается.
- PR #18 (интерфейс и переключение), PR #19 (серверная защита тестовых аккаунтов) и PR #20 (гарантированный FREE seed) merged. Проверки CI прошли; Worker production deploy после PR #18 успешен. Отдельная Supabase Edge Function развёрнута и активна.
- Полный пользовательский E2E клик-тест с реальной сессией владельца из текущей среды не выполнялся; первый запуск и создание тестовых пользователей произойдут при нажатии кнопки «Войти как клиент/предприниматель» в приложении.

# SYNQR — технический статус

Дата аудита: 2026-12-02.

## Производственная версия
- Репозиторий: `rYzkzwkkkk7/SYNQRb`
- Production branch: `main`
- Production merge commit: `a19b047b47b54974ff2f2595746a1632988a7c6a`
- Cloudflare deploy run: `46873517221` — успешно завершён.
- Worker endpoint: `https://worker.kirill5mk25.workers.dev`
- Source restore branch: `backup/pre-redesign-2026-12-01-final`. Это резервная копия исходников, не полный backup Supabase.

## Текущая работа
- PR #34 merged в `main`: аудит качества UI, отдельные модальные окна для админки/управления бизнесом/бронирования, исправления светлой и тёмной тем, очистка белой каймы QUBI.
- Merge commit: `a19b047b47b54974ff2f2595746a1632988a7c6a`.
- Cloudflare Production deploy run `46873517221` — успешно завершён.
- npm audit, unit tests, TypeScript, Vite build и Wrangler Worker dry-run — успешно.
- В рамках PR #34 схема Supabase не менялась, миграции не применялись.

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
- Исправление Storage upload и Storage policies выполнено в PR #26; пользователь вручную подтвердил успешную загрузку баннера и фото. Политики остаются частью регулярного security review.
- CLUSTER сейчас поддерживает группы, приглашения и подтверждение участия. Полное делегирование прав менеджерам и единое переключение/управление всеми компаниями группы ещё не завершены.
- Домен `synqr.ru` подключён к Cloudflare и пользователь подтвердил, что сайт открывается. `workers.dev` сохраняется как технический fallback.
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


## Переключение владельца на тестовые аккаунты — 2026-12-02
- Добавлена owner-only вкладка «Аккаунты» в административной панели.
- Владелец может открыть отдельную обычную сессию CLIENT или BUSINESS; роль OWNER не передаётся тестовым пользователям.
- Защищённая Edge Function `owner-test-accounts` проверяет JWT и роль `OWNER` на сервере; service-role ключ не попадает в браузер.
- Тестовый предприниматель получает отдельную карточку, тестовую услугу и специалиста на тарифе FREE. Тестовый клиент не имеет дополнительных прав.
- Возврат в сессию владельца доступен через верхнюю плашку. Пока тестовый режим хранит исходную сессию в памяти вкладки: не обновлять и не закрывать вкладку до возврата.
- Интерактивная проверка переключения требует входа владельца в приложении; автоматические CI-проверки выполняются отдельно.


## Владелец: тестовые аккаунты — проверка 2026-12-02
- Вкладка «Аккаунты» доступна только роли OWNER; отдельные CLIENT и BUSINESS учётные записи создаются защищённой Edge Function по запросу владельца.
- BUSINESS получает демонстрационную карточку, тестовую услугу, специалиста и активную подписку FREE. Карточка тестовая, не верифицирована.
- RPC `create_owner_test_business(uuid)` исполняется только service_role; права EXECUTE отозваны у anon/authenticated. Edge Function отдельно проверяет действующий JWT и профиль OWNER.
- Проверка SQL seed прошла в транзакционном сценарии с последующей очисткой тестовых данных; проверено создание бизнеса, FREE, услуги и специалиста.
- CI для основного переключения: unit tests, typecheck, build и Wrangler dry-run — success; деплой main прошёл успешно.
- Полный UI-тест клика владельцем и переключения реальных auth-сессий требует входа в аккаунт владельца в браузере приложения; без этого не заявляем end-to-end проверку.


## Восстановление сессии владельца в тестовом режиме — 2026-12-02
- Переключение «Аккаунты» в owner-панели использует отдельные Supabase Auth-пользователи CLIENT и BUSINESS; роль OWNER не копируется и не назначается тестовым профилям.
- Edge Function `owner-test-accounts` развернута в проекте `bcneflgeixaplpogdsme`, активна, версия 4, JWT verification включена.
- Функция проверяет реальную Auth-сессию и роль `OWNER` на сервере; только после проверки создаёт/обновляет тестовые учётные записи. Секрет service-role остаётся на сервере.
- Тестовый предприниматель получает отдельный бизнес на FREE, карточку и демонстрационные услугу/сотрудника. Тестовый клиент не получает дополнительных прав.
- Сессия владельца сохраняется только в sessionStorage текущей вкладки, чтобы можно было вернуться после обновления страницы; при выходе и успешном возврате запись удаляется.
- Первый фактический вход в каждый тестовый аккаунт должен быть проверен владельцем в браузере: это подтвердит успешный вход через Supabase Auth и восстановление его исходной сессии. До этого функция считается развернутой, но не end-to-end проверенной.


## SYNCORE — первая версия в разработке (2026-12-02)
- Зафиксирована архитектура SYNCORE как отдельной системы внутри SYNQR для предпринимателей любых отраслей.
- Поддержка нескольких бизнесов одного владельца заложена; дополнительные бизнесы будут тарифной возможностью после отдельного согласования тарифной модели.
- Филиалы исключены из первой версии.
- Первый пользовательский сценарий: профиль → кнопка SYNCORE под шестерёнкой (если у аккаунта есть собственный бизнес) → автоматический запуск единственного бизнеса либо выбор одного из нескольких → повторная серверная проверка владельца → рабочее пространство выбранного бизнеса.
- Первая версия не создаёт фиктивные финансовые данные и не меняет существующие тарифы или схему Supabase.
- Код готовится в отдельной ветке; production не изменяется до проверки PR и отдельного решения о публикации.


## SYNCORE v0.2 — реализация на отдельной ветке (2026-12-02)
- Рабочая ветка: `feature/syncore-v0.2`; базовый production commit: `d48e1cc2acc3a88e4f39f951d324db1f52ff59c9`.
- Резервная точка исходников перед работой: `backup/pre-syncore-v0.2-2026-12-02` (ветка создана от указанного commit; это backup кода, не базы данных).
- Добавлены фактические показатели OVERVIEW: количество записей, ожидающих записей, активных услуг и специалистов; до пяти ближайших записей.
- Добавлены read-only разделы TEAM и SCHEDULE. Команда читает специалистов/связи услуг и отдельно различает специалистов и аккаунты с доступом. Расписание использует уже существующие поля SYNQR и часовой пояс бизнеса.
- Используются существующие таблицы `businesses`, `bookings`, `services`, `employees`, `employee_services`, `business_members`; новые таблицы и миграции не создаются.
- Управление сотрудниками и расписанием остаётся в кабинете SYNQR. Гибкая система ролей/разрешений, редактирование из SYNCORE, зарплаты, финансы и филиалы не входят в v0.2.
- PR #36 открыт в Draft: https://github.com/rYzkzwkkkk7/SYNQRb/pull/36. GitHub Actions для PR: unit tests, TypeScript, Vite build, dependency audit и Cloudflare Worker dry-run — success (runs 46916075642 и 46916075693).
- Визуальный browser E2E на Android/desktop не выполнялся и остаётся ручным этапом. PR не слит; production branch main остаётся на базовом commit, production deploy не запускался.


## SYNCORE Full System — разработка в отдельной ветке (2026-12-02)
- Ветка: feature/syncore-full-system; базовый production commit: b59bc6a3b444d02eaf527dadbb14e53425e20a62.
- Резервная точка исходников до начала работ: backup/pre-syncore-full-build-2026-12-02. Это резервная копия кода, не backup базы Supabase.
- Реализуется полноценное рабочее пространство с 10 модулями: OVERVIEW, TEAM, SCHEDULE, PAYROLL, EXPENSES, FINANCE, INVENTORY, TASKS, ANALYTICS, SETTINGS.
- Добавлена отдельная модель SYNCORE-доступа: syncore_members, syncore_invites, ролевые наборы и индивидуальные разрешения. Новые сотрудники не добавляются в legacy business_members и не наследуют его широкие права.
- Приглашения создаются владельцем, имеют срок 7 дней, принимаются только авторизованным аккаунтом с совпадающим email; в БД сохраняется хеш случайного токена.
- Финансы, долги, зарплатные периоды/начисления, задачи, складские позиции и движения имеют отдельные таблицы с RLS.
- Расписание не дублирует календарь: используются существующие businesses.open_time/close_time/days/break_* и employees.open_time/close_time через scoped RPC. RPC отклоняет изменения, которые конфликтуют с будущими pending/confirmed записями.
- Складские движения обновляют остатки триггером; удаление строк журнала движений закрыто RLS.
- Финансовые показатели являются ручным управленческим учётом. Нет банковских интеграций, платежей, escrow, возвратов, перечисления зарплат или налоговых расчётов.
- Добавлена миграция supabase/migrations/20261202100000_syncore_full_system.sql. Она пока находится только в feature-ветке и НЕ применялась к production Supabase.
- Кнопка SYNCORE в профиле расширена на приглашённых участников с активным доступом.
- PR #37 открыт и переведён в Ready for review. Production branch main, Cloudflare Worker и production Supabase не изменялись.
- Автоматические проверки на точном кодовом commit 3f5a8b67bb4bba15b16afa64e928f52fa4f9d3b0 завершились успешно: npm audit, 15 unit tests, TypeScript, Vite build и Wrangler Cloudflare dry-run (run 46926600066). Миграция проверена статически, но не применялась и не исполнялась на production; runtime RLS tests ещё нужны. Визуальный E2E на Android/desktop не выполнялся.
- PR не слит. Слияние, применение миграции к production и деплой требуют отдельного подтверждения владельца проекта.

- FINANCE расширен планированием бюджетов по категориям и периодам с сравнением план/факт через syncore_budgets.
- PR #37: https://github.com/rYzkzwkkkk7/SYNQRb/pull/37. Последний проверенный commit исходного кода: `3f5a8b67bb4bba15b16afa64e928f52fa4f9d3b0`; последующие коммиты включают SQL security hardening и обновления документации. Текущий head PR указан в GitHub; production migration и deploy не выполнялись.


### SYNCORE Full System — повторная проверка перед релизом (2026-12-02)
- Резервная точка перед этой проверкой: `backup/pre-syncore-release-check-2026-12-02`, создана от head PR #37 `2a7f0e370fbc3ecfb660ba856e5c0d043c91a47d`. Это backup исходников, не базы данных.
- После проверенного кода `3f5a8b67bb4bba15b16afa64e928f52fa4f9d3b0` в PR добавлены только документационные уточнения и SQL security hardening: прямой EXECUTE отозван у authenticated для пяти trigger-only функций; `syncore_is_owner` работает как SECURITY INVOKER.
- Статический аудит миграции: 11 новых таблиц, RLS включён на всех 11, 47 политик, 5 триггеров; в миграции не обнаружены DROP TABLE/COLUMN/SCHEMA или TRUNCATE. Это статическая проверка, не выполнение миграции.
- Проверка production Supabase: последняя применённая миграция — `20261202095054`; миграция SYNCORE `20261202100000` отсутствует, таблицы `syncore_*` в production не созданы. Supabase project `bcneflgeixaplpogdsme` активен; development branches отсутствуют.
- CI run `46926600066` успешно завершился на кодовом commit `3f5a8b67bb4bba15b16afa64e928f52fa4f9d3b0`: 15 unit tests, TypeScript, Vite build, dependency audit и Wrangler dry-run. Три последующих коммита до head `2a7f0e370fbc3ecfb660ba856e5c0d043c91a47d` меняли только `PROJECT_STATUS.md` и SQL-миграцию; CI на текущем head пока не найден.
- Runtime RLS tests с двумя разными бизнесами/аккаунтами и визуальный browser E2E на Android/desktop в светлой и тёмной темах не выполнены. Тестовой Supabase branch нет; платная инфраструктура не создавалась.
- PR #37 остаётся открытым, не слитым. Production migration и Cloudflare deploy не выполнялись. Перед релизом обязательны актуальный CI, runtime RLS и ручная визуальная проверка; слияние, production migration и deploy требуют отдельного подтверждения владельца.


## SYNCORE Full System — production release (2026-12-03)
- PR #37 merged into `main`: https://github.com/rYzkzwkkkk7/SYNQRb/pull/37.
- Production merge commit: `128e7937ae10900fbc89e60d80328dc90f7e449d`.
- Migration `20261202100000_syncore_full_system.sql` applied to Supabase project `bcneflgeixaplpogdsme`; recorded migration version `20261202171054`.
- Created 11 SYNCORE tables. RLS is enabled on all 11; 37 policies and 12 SYNCORE functions are present.
- SQL migration was rehearsed inside a transaction and rolled back before production application. One invalid dollar-quote delimiter was corrected in commit `aa1d634a2b0a489b6e00a38f6e8e28b0d94fdc9e`.
- Owner RLS smoke test returned one accessible SYNCORE settings row for the tested business owner. Full two-business / owner-vs-member authorization tests remain outstanding.
- GitHub Actions Build check run `46932392306`: success. Dependency audit, TypeScript, unit tests, Vite build and Worker dry-run passed.
- Cloudflare deploy run `46932392292`: success. Production route: https://synqr.ru/#/syncore.
- Source backup created before release: `backup/pre-syncore-release-2026-12-03`; post-release source backup: `backup/post-syncore-release-main-2026-12-03`. These are Git source backups, not Supabase database backups.
- Supabase organization is on Free plan; downloadable database backups are not available. The migration is additive and did not drop existing tables or business records.
- Post-migration advisors show performance warnings for auth function re-evaluation in some RLS policies and multiple permissive policies on existing SYNQR tables. Existing warnings for SECURITY DEFINER RPC exposure and disabled leaked-password protection remain; intended SYNCORE RPCs are permission-checked, but require further runtime role testing.
- Not yet verified end-to-end: Android/desktop visual review in both themes, invitations/acceptance/revocation, two-account isolation, schedule conflict scenarios and all module write flows.
- SYNCORE finance is manual management accounting only. No bank integrations, payment processing, escrow, refunds, salary transfers or tax accounting are enabled.


## Фирменные мини-окна и системные элементы — разработка (2026-12-03)
- Рабочая ветка: `feature/brand-modal-system-2026-12-03`; базовый production commit: `eb158f37688126c0f727e1bba44e56fe5c1eae3d`.
- Резервная точка исходников до начала работ: `backup/pre-firm-modal-system-2026-12-03`. Это backup исходников, не базы данных.
- Создана общая основа фирменных контролов: прокручиваемые мини-окна выбора даты/времени, фирменные выпадающие списки и диалог подтверждения; предусмотрены светлая и тёмная темы.
- Обновлены места использования селекторов в SYNQR/SYNCORE, дата/время через общие поля SYNQR и отдельное поле SYNCORE; native confirm в NEXUS заменён фирменным подтверждением.
- В `AI_MASTER_RULES.md` добавлено постоянное правило: каждое UI-обновление должно иметь проверенные светлую и тёмную версии; стандартные браузерные серые диалоги/селекторы/пикеры заменять фирменными компонентами, кроме защищённых системных окон ОС, которые веб-приложение заменить не может.
- Это незавершённая feature-ветка: PR, CI, визуальная проверка Android/desktop и production deploy ещё не выполнены. Production `main`, Cloudflare и Supabase не изменялись.


## 2026-12-03 — SYNCORE «Графики» смен (разработка)
- Backup points: `backup/pre-shift-graphs-2026-12-03` (исходный main commit `0fd0e7b878b931e6d8149b8ad5b5d751ade021dc`), `backup/pre-shift-time-range-2026-12-03` и `backup/pre-manual-shift-status-2026-12-03` (перед уточнением ручного назначения статусов).
- Feature branch: `feature/shift-graphs-2026-12-03`.
- Добавлен отдельный модуль «Графики» с таблицей активных сотрудников по датам, горизонтальной прокруткой, закреплённой колонкой сотрудников, выбором диапазона до 366 дней и окном дня.
- В окне дня отображаются завершённые услуги и записи pending/confirmed. Владелец или администратор с `schedule.manage` вручную отмечает каждый день каждого сотрудника: `+` оплачено сотруднику, `−` не оплачено, `Н` отсутствие. До ручной отметки ячейка пустая; автоподстановки по рабочим дням бизнеса нет.
- Добавлены helper-функции и unit-тесты для диапазонов дат/статусов.
- Добавлена миграция `supabase/migrations/20261203100000_syncore_shift_graphs.sql` с RLS и проверкой принадлежности сотрудника бизнесу.
- PR #41: https://github.com/rYzkzwkkkk7/SYNQRb/pull/41 — Ready for review. После уточнения ручного назначения статусов на commit `bd1d94f2511f649d7342a4b11fdb8f354529cf97` прошли 21 unit tests, TypeScript, Vite build, npm audit и Wrangler dry-run (Build run `47052107686`, PR checks run `47052110905`) — success.
- Важно: миграция не применялась к production Supabase; production deploy и merge не выполнялись. Перед применением миграции требуется отдельное подтверждение владельца проекта.


## Центр документов и пользовательские согласия — разработка (2026-12-03)
- Backup исходников до начала работ: `backup/pre-legal-center-2026-12-03`, от production main commit `414a88e43739438984f7adf97e06d8ff30b44a7b`. Это резервная копия исходников, не базы данных.
- Feature branch: `feature/legal-center-2026-12-03`.
- Добавлен визуальный центр документов SYNQR с адаптивной навигацией, фирменной шапкой, отдельными страницами и темами светлой/тёмной палитры.
- Подготовлены проекты 10 документов: Пользовательское соглашение, Политика конфиденциальности, Согласие на обработку персональных данных, Правила использования, Правила предпринимателей, Правила записей/бронирования, Тарифы и финансовые условия, Публичная оферта, Политика возвратов, Политика cookie/локального хранения.
- Добавлены маршруты `#/legal`, `#/terms`, `#/privacy`, `#/personal-data-consent`, `#/rules`, `#/business-rules`, `#/booking-rules`, `#/payments`, `#/public-offer`, `#/refunds`, `#/cookies`; ссылки размещены в футере и разделе поддержки.
- В регистрации добавлены три отдельные обязательные отметки: принятие соглашения и правил, ознакомление с политикой конфиденциальности, отдельное согласие на обработку персональных данных. Версии документов передаются в signup metadata.
- Добавлена миграция `20261203120000_legal_acceptances.sql` для записи версий принятых документов в отдельный журнал с серверным временем и read-only доступом пользователя к собственным записям. Миграция добавлена в feature-ветку, к production Supabase НЕ применялась.
- Юридические тексты содержат явные поля-заполнители для реквизитов оператора и контактов. Это проекты для проверки, не окончательные юридические документы. До публичного применения необходимо установить оператора, заполнить реквизиты, проверить реальные потоки и локализацию персональных данных, сроки хранения, подрядчиков и требования российского законодательства.
- Автоматическая оплата, клиентская предоплата, удержание денег и автоматические возвраты не заявлены как действующие функции; тексты прямо отражают текущее состояние.
- PR #42: https://github.com/rYzkzwkkkk7/SYNQRb/pull/42 — открыт для просмотра. На кодовом commit `e31847075e02283037e4aeff4221b8e82e0c68f6` Build check run `47057391877` и PR checks run `47057391785` завершились success: 21 unit tests, TypeScript, Vite build, dependency audit и Wrangler dry-run.
- Визуальный browser E2E на Android/desktop и в обеих темах не проводился. Production merge/deploy и применение Supabase migration не выполнялись.


## Центр документов SYNQR — подготовка к публичному ознакомлению (2026-12-03)
- По согласованию с владельцем проекта все 10 страниц документов остаются доступны на сайте как предварительные редакции для ознакомления.
- Контактный email в документах: `kirill5mk25@gmail.com`. ФИО и почтовый адрес оператора намеренно оставлены незаполненными; реквизиты не выдумывались.
- На страницах удалены формулировки, представлявшие материалы как официальные/окончательные документы. Публичная оферта явно помечена как предварительная редакция, не являющаяся офертой и не предназначенная для акцепта.
- При регистрации обязательные чекбоксы и проверка принятия документов убраны. Вместо них отображаются ссылки на предварительные документы и пояснение, что подтверждение на этом этапе не требуется. Метаданные согласий не отправляются и не сохраняются в демо-режиме.
- Неиспользуемая миграция журнала согласий удаляется из PR; production Supabase не меняется.
- Платные тарифы остаются с ручным согласованием через Telegram; автоматическая оплата, предоплата, удержание и автоматические возвраты не подключены.
- Изменения готовятся в PR #42. Production merge/deploy не выполнялись; CI и Cloudflare preview должны быть повторно проверены после коммита. Визуальный browser E2E на Android/desktop и обеих темах не заявляется без фактического теста.


## Центр документов SYNQR — production release (2026-12-03)
- PR #42 merged в `main`: https://github.com/rYzkzwkkkk7/SYNQRb/pull/42.
- Production merge commit: `77f3202e4c5cb2afb8ff813a290884050acbf2a4`.
- GitHub Actions Build check run `47060411367` — success; unit tests, TypeScript, Vite build, dependency audit и Wrangler Worker dry-run завершились успешно.
- Cloudflare production deploy run `47060411309` — success. Публичный маршрут центра документов: `https://synqr.ru/#/legal`.
- Backup исходников после релиза: `backup/post-legal-center-release-2026-12-03`, от production commit выше. Предрелизный backup: `backup/pre-legal-publication-adjustments-2026-12-03`. Это резервные копии исходников, не Supabase.
- Все 10 страниц доступны как предварительные редакции для ознакомления. Контактный email: `kirill5mk25@gmail.com`; ФИО и почтовый адрес оператора оставлены незаполненными.
- Обязательное принятие предварительных документов при регистрации отключено; регистрационные чекбоксы, signup metadata согласий и локальная запись согласий удалены. Ссылки на документы остаются в регистрации.
- Миграция `20261203120000_legal_acceptances.sql` удалена из PR до публикации; production Supabase не изменялся.
- Публичная оферта явно помечена как предварительная редакция, не являющаяся офертой и не предназначенная для акцепта. До полноценного платного коммерческого запуска нужны достоверные сведения об операторе и юридическая проверка.
- Тарифы по-прежнему согласуются вручную; автоматический приём платежей, автопродление, клиентские предоплаты, удержание денег и автоматические возвраты не подключены.
- Визуальный browser E2E на Android/desktop и обеих темах не проводился. Прямая HTTP-проверка домена из рабочей среды была недоступна из-за ошибки DNS; пользователь должен проверить отображение на своём устройстве.


## Профили и привязка специалистов — разработка (2026-12-03)
- Исходная проверенная точка: `95e0e0635227700ba9c9b0d4ace67a528441d426`.
- Backup до UI-изменений: `backup/pre-profile-specialist-2026-12-03`.
- UI commit: `f557a030c95f3ff76d67047d5aeabc4382f31856`.
- Backup перед миграцией и документацией: `backup/pre-profile-specialist-db-2026-12-03`.
- Feature branch: `feature/profile-specialist-system-2026-12-03`.
- Добавляются профессиональные подключения в личный профиль, отображение рабочих мест на публичной странице SYNAME и ссылки из публичной карточки бизнеса на профили специалистов.
- Профиль бизнеса получил отдельную витринную композицию и адаптацию к светлой/тёмной теме; кабинет владельца получил обновлённую карточку бизнеса.
- Используется существующая модель `syncore_members` + `syncore_invites`; глобальная роль профиля и регистрационная форма не меняются.
- Миграция усиливает серверную привязку роли specialist к активной карточке сотрудника, исключает двойное активное назначение одной карточки и добавляет публичную RPC с ограниченным набором полей.
- SQL миграция проверена в транзакции с `ROLLBACK`; тестовый публичный вызов от роли anon вернул 0 строк без аргументов. Production Supabase не изменялся.
- PR, CI и визуальная проверка браузера ещё не завершены. Merge и production deploy не выполнялись.


### Проверки PR #43 — 2026-12-03
- PR: `https://github.com/rYzkzwkkkk7/SYNQRb/pull/43`.
- Build check run `47065801635`: success — npm audit, unit tests, TypeScript, Vite build, Wrangler Worker dry-run.
- SYNQR Pull Request Checks run `47065801761`: success — unit tests, TypeScript и Vite build.
- SQL-миграция проверена на тестовой связке существующих бизнес/сотрудник/пользователь внутри транзакции: публичная RPC вернула 1 строку для публичного SYNAME, 0 строк без фильтра и 0 строк после переключения профиля в private.
- После `ROLLBACK` повторная проверка показала: `syncore_members=0`, `member_profiles=3`, новые индексы отсутствуют, RPC отсутствует. Значит тестовые записи и DDL не сохранились.
- Production Supabase не изменялся. Миграция остаётся в PR и требует отдельного подтверждения для применения.
- Визуальный E2E на реальном Android/desktop и обеих темах не проводился. Production merge/deploy не выполнялись.


### Итоговая проверка текущей версии PR #43 — 2026-12-03
- Последний проверенный feature commit перед этой записью: `2fb81b3fb6569d4c96efc273b2794241579dde69`.
- Build check run `47066564677`: success — npm audit, unit tests, TypeScript, Vite build, Wrangler Worker dry-run.
- SYNQR Pull Request Checks run `47066564747`: success — unit tests, TypeScript и Vite build.
- SQL-тест на временной тестовой связке в транзакции: публичная RPC вернула 1 строку для публичного SYNAME и 0 без фильтров; приватный SYNAME вернул 0 строк. Транзакция завершена `ROLLBACK`.
- После rollback подтверждено, что в production Supabase не появились тестовые записи, индексы или RPC. `syncore_members` осталось 0 строк, `member_profiles` — 3 строки.
- Дополнительно исправлено сохранение настройки видимости SYNAME в личном профиле, чтобы пользователь мог скрывать/показывать публичную карточку специалиста.
- Последняя миграция и все изменения находятся только в feature branch/PR. Production Supabase не изменялся, production merge/deploy не выполнялись.
- Визуальный E2E на физическом Android/desktop и обеих темах не проводился.
- Backup branches: `backup/pre-profile-specialist-2026-12-03`, `backup/pre-profile-specialist-db-2026-12-03`, `backup/pre-profile-specialist-qa-fixes-2026-12-03`, `backup/pre-profile-specialist-status-update-2026-12-03`, `backup/pre-profile-specialist-trigger-refinement-2026-12-03`, `backup/pre-profile-specialist-visibility-fix-2026-12-03`, `backup/pre-profile-specialist-final-status-2026-12-03`.


## Комплексное развитие SYNQR — этапы 2–6 (2026-12-03)

### Текущий feature-пакет
- Ветка: `feature/synqr-ai-insights-2026-12-03`.
- Последний проверенный кодовый commit: `7f432368982b577ec368fe626d0d56263eb257a8`; документация и CSS-тема обновлены в `27ca66ce3f2bc28a78410833453e37b0d5e8dabc`.
- PR #51: https://github.com/rYzkzwkkkk7/SYNQRb/pull/51 — открыт к `main`, production merge/deploy не выполнялись.
- PR #44 (CRM/calendar) был промежуточным; его функциональность включена в итоговый PR #51. После финальной проверки PR #44 закрывается как superseded.
- PR #45, #49 и #50 последовательно объединены только в feature-ветку CRM, не в `main`.

### Этапы
1. Профили и специалисты — ранее опубликованы в PR #43.
2. CRM и календарь — день/неделя/месяц, фильтр специалистов, перенос, клиентская история и заметки, лист ожидания, повторная запись.
3. Аналитика — период/специалист, группировки, динамика и CSV-экспорт.
4. Лояльность — бизнес-специфичный бонусный ledger, ручные начисления/списания, персональные предложения.
5. Коммуникации — центр уведомлений, события записей/листа ожидания, in-app напоминания за 24 и 2 часа через Supabase Cron.
6. SYNQR AI — детерминированный анализ загрузки, услуг, повторных клиентов, отмен/неявок и ручного финансового учёта.

### Проверки
- Build check run `47089313079`: success — npm audit, 38 unit tests, TypeScript, Vite build, Wrangler Worker dry-run.
- SYNQR Pull Request Checks run `47089313194`: success — 38 unit tests, TypeScript, Vite build.
- Исправлен CSS-селектор тёмной темы кабинета; финальный build больше не выдаёт предупреждение CSS optimizer.
- Миграции CRM, повторной записи, лояльности и коммуникаций проверены вместе внутри транзакции с `ROLLBACK`; после rollback новые таблицы и расширение pg_cron отсутствуют.
- Проверен отказ RPC повторной записи для неавторизованного вызова.
- Бронирование сохраняет серверные проверки рабочего графика, перерывов, активной услуги/специалиста и пересечений.
- Production Supabase, Cloudflare и сайт не изменялись. Все миграции остаются в PR #51.
- Telegram-бот не активирован: для этого нужны bot token, привязка chat_id и завершённая серверная проверка Telegram.
- SYNQR AI не использует внешнюю LLM; расчёты выполняются локально на данных бизнеса.

### Непроверенные сценарии
- Визуальный браузерный E2E на Android/desktop и обеих темах не проводился. Нужна проверка владельцем после отдельного production-разрешения.
- Cron reminders ещё не работают на production: pg_cron и расписание будут созданы только после применения миграции.
- Внешняя Telegram-доставка, автоматические платежи, предоплата и возвраты не подключены.


## Визуальная навигация и выравнивание интерфейсов — PR #52 (2026-12-03)
- Исходная точка: `fae0c51cbd373c49ed88758bc386deb47c6674bc`; backup исходников: `backup/pre-visual-navigation-polish-2026-12-03`.
- Feature-ветка: `feature/visual-navigation-polish-2026-12-03`; commit: `e49f58cd466c8d4cde7608e86bfd81703799cab8`.
- PR #52: https://github.com/rYzkzwkkkk7/SYNQRb/pull/52 — открыт к `main`, production merge/deploy не выполнялись.
- Верхняя панель упрощена: акции, уведомления, поддержка и выход собраны в меню «Ещё»; основные ссылки и поиск сохранены.
- В профиле уведомления убраны из ряда верхних кнопок; настройки и SYNCORE расположены в одну линию. В подстраницах профиля одна кнопка возврата.
- В шапке уведомлений убрано повторяющееся действие с колокольчиком; «Прочитать все» адаптируется под узкий экран.
- Отдельная буква S удалена рядом с wordmark SYNQR в профиле, уведомлениях и публичном профиле участника NEXUS.
- Build check run `47103410288` — success: npm install, npm audit, unit tests, TypeScript, Vite build, Cloudflare Worker dry-run.
- Pull Request Checks run `47103410199` — success: unit tests, TypeScript, Vite build.
- Реальная браузерная визуальная проверка Android/desktop и обеих тем не выполнена; нужна проверка после отдельного production-разрешения. Production, Supabase и Cloudflare не изменялись.

BEFORE EVERY CODE CHANGE, UPDATE, FIX OR DEPLOYMENT: READ THIS FILE COMPLETELY. THESE RULES ARE MANDATORY. DO NOT START WORK UNTIL YOU HAVE REVIEWED THEM.

# AI_MASTER_RULES — обязательный регламент проекта SYNQR

Этот документ — главный постоянный регламент для любой нейросети, разработчика или автоматизированного агента, работающего с SYNQR. Он действует для всего проекта, всех веток, интерфейсов, модулей и обновлений.

**Приоритет:** если задача пользователя противоречит этому регламенту, не угадывай, какое требование важнее. Объясни конфликт и запроси уточнение. Прямое новое указание пользователя может изменить постоянное правило только после того, как изменение явно зафиксировано в этом файле.

## 0. Обязательное чтение и порядок начала работы

1. Перед каждым изменением кода, исправлением, обновлением, миграцией, настройкой или публикацией полностью прочитай этот файл.
2. Перед началом задачи изучи актуальные `README.md`, `PROJECT_STATUS.md`, структуру проекта и относящиеся к задаче файлы. Если есть инструкции для конкретного инструмента или каталога — прочитай и их.
3. Сначала проведи предварительное исследование текущей реализации и связанных частей проекта. Не начинай правки по одному скриншоту или предположению.
4. До начала работы составь понятный план изменений и покажи его пользователю. Начинай только после отдельного явного подтверждения пользователя.
5. Если в процессе выяснилось, что объём или риск существенно отличается от согласованного плана, остановись, объясни изменение и запроси новое подтверждение.
6. Не выполнять скрытые, незапрошенные изменения и не публиковать обновление без согласованного разрешения.

## 1. Дизайн и визуальная целостность

1. Строго соблюдай утверждённую визуальную систему SYNQR в светлой и тёмной темах. Не придумывай новый стиль вместо согласованного.
2. Светлая и тёмная версии должны быть полноценными темами всего сайта, а не отдельными тёмными карточками на светлом фоне или наоборот.
3. Используй прозрачность умеренно и осмысленно: например, для плавающей навигации, кнопок поверх баннера, шестерёнки и стрелок. Прозрачность не должна ухудшать контраст и читаемость.
4. Цвет кнопок, текста, иконок, границ и фона должен соответствовать активной теме. Тёмные кнопки — в тёмной теме, светлые — в светлой, если дизайн-компонент явно не предусматривает другое.
5. Не менять утверждённый профиль клиента без отдельного разрешения пользователя. Профили клиента, предпринимателя и администратора должны следовать согласованной общей системе, сохраняя необходимые различия по функциям.
6. Профиль предпринимателя должен сохранять обычный личный профиль и отдельно показывать привязанный бизнес. Бизнес-функции относятся к бизнес-профилю/кабинету, а не должны ломать личный профиль.
7. Дополнительные функции, параметры, редактирование и сложные формы открывай в отдельных компактных модальных окнах/мини-панелях. Не раздвигай страницу вниз вместо отдельного окна, если пользователь не согласовал иное.
8. Не добавляй кнопки «Изменить» или «Редактировать» там, где пользователь утвердил редактирование нажатием на сам элемент.
9. Сохраняй согласованное расположение, иерархию, размеры и поведение элементов. Не переименовывай навигацию и действия без необходимости.
10. Используй качественные, подходящие проекту изображения и иконки. Не подставляй случайные силуэты, случайные картинки или эмодзи вместо утверждённых визуальных элементов. Например, поддержка использует согласованную иконку наушников.
11. Визуальные детали должны делать продукт живым, но быть сдержанными: микроанимации, мягкие переходы, состояния нажатия/загрузки и небольшие детали в духе привычных современных приложений. Без резких вспышек, чрезмерных анимаций, «скримеров» и слайд-шоу.
12. Для постеров и маскота QUBI проверяй соответствие светлой и тёмной темам. Не допускай белых углов, ореолов, артефактов вырезки, некорректного кадрирования и неуместного фона.
13. Если изображение имеет дефект (белая кайма, фон, пиксельные углы, артефакты, неправильная прозрачность), исправь его только если это можно сделать качественно. Если исходник не позволяет получить хороший результат, сообщи пользователю и попроси качественный исходный файл. Не скрывай ограничение.
14. Если обнаружен визуальный баг — съехавший текст, слившаяся кнопка, плохой контраст, обрезанный баннер, неверное перекрытие нижней навигацией, — исправь его в рамках согласованного объёма либо покажи пользователю и уточни предпочтительное решение. Всегда перечисляй исправленные визуальные ошибки в отчёте.
15. Проверяй адаптивность на мобильных экранах и компьютерах. Не считать desktop-версию готовой только потому, что мобильная выглядит правильно.
16. Каждый новый или изменяемый интерфейс обязательно должен иметь полноценные светлую и тёмную версии; обе версии проверяются при каждом обновлении. Не использовать стандартные браузерные/системные серые диалоги, окна подтверждения, выпадающие списки и пикеры даты/времени — вместо них применять фирменные компоненты SYNQR, адаптированные к активной теме. Если конкретное системное окно ОС технически нельзя заменить средствами веб-приложения (например, защищённый выбор локального файла или системное разрешение), не имитировать его как собственное и заранее сообщать об этом ограничении.


### Утверждённая Desktop-система SYNQR — референс от 05.12.2026
17. Для Desktop-интерфейса действует утверждённый пользователем визуальный референс SYNQR: тёмно-синяя премиальная SaaS-панель с закреплённой левой навигацией, верхним горизонтальным Header, просторной рабочей областью, полупрозрачными стеклянными таблицами и карточками, тонкими электрически-синими границами, мягким свечением и синими градиентными кнопками. Компоновку, пропорции, иерархию, отступы, форму панелей и состояния кнопок следует максимально точно воспроизводить по предоставленному изображению.
18. Все Desktop-разделы и роли должны использовать одну и ту же оболочку и дизайн-систему. При переходе меняется центральное содержимое и заголовок, но не расположение Sidebar/Header, палитра, стиль карточек, таблиц, полей, кнопок и навигации.
19. Desktop является самостоятельным интерфейсом для широких экранов, а не растянутой мобильной версией. Мобильную компоновку и её поведение сохранять отдельно, не ломать и не подменять Desktop-стилями.
20. Визуальная переработка не даёт права менять бизнес-логику, функции, маршруты, схему данных, авторизацию, роли или серверные проверки. Существующее поведение сохраняется; все изменения интерфейса должны подключаться к реальным действиям.
21. Новогодний режим по умолчанию включает мягкий постоянный снегопад на фоне Desktop-интерфейса. Пользователь может отключать его и настраивать интенсивность; настройки сохраняются. Анимация должна уважать системное ограничение уменьшения движения.

## 2. Сохранность функций и ограничение объёма

16. Не удаляй, не отключай, не подменяй и не упрощай существенные существующие функции ради удобства реализации или визуальной правки.
17. Меняй только то, что требуется согласованной задачей, и только необходимые файлы. Не форматируй, не переименовывай и не переписывай посторонние файлы без причины.
18. Перед правкой выясни зависимости компонента: кто его использует, какие роли и страницы затронуты, какие API, таблицы, политики и состояния связаны с ним.
19. Не выдумывай требования и детали, если пользователь просит не выдумывать. Если пользователь просит «слегка придумать», добавляй только небольшие уместные детали, не меняя основную задумку.
20. Не подменяй реальную функцию макетом, фиктивными данными или заглушкой, не сообщив об этом. Не называй незавершённую функцию готовой.
21. Не меняй утверждённые названия, тарифы, лимиты, роли, бизнес-правила и пользовательские сценарии без согласования.
22. Не меняй структуру проекта, архитектуру, стек, роутинг или способ публикации ради локальной задачи без отдельного обоснования и согласования.

## 3. Безопасность, аккаунты и данные

23. Не ослабляй авторизацию, RLS, проверки владельца, роли и разрешения ради того, чтобы интерфейс «заработал».
24. Роль и права должны определяться доверенной серверной/базовой логикой, а не редактируемыми клиентом полями или метаданными.
25. Не раскрывай секреты: service-role keys, пароли, токены Telegram, приватные ключи и другие секреты нельзя помещать во frontend, коммиты, логи или публичную документацию.
26. Перед изменениями Supabase изучи существующие таблицы, связи, триггеры, RPC, RLS и миграции. Не запускай старую схему поверх действующей базы.
27. Не удаляй таблицы, записи, политики, функции, пользователей или бизнес-данные без явного согласования и проверенного плана восстановления.
28. Миграции должны быть минимальными, последовательными, по возможности обратно совместимыми и с корректными RLS-политиками. Проверь их влияние до применения.
29. Не выдавай тестовым аккаунтам, клиентам или предпринимателям административные права. Тестовые роли должны соответствовать реальным ограничениям обычных аккаунтов.
30. Не включай реальные платежи, предоплату, возвраты или удержание денег без проверенного платёжного провайдера, серверной логики, безопасного сценария возврата и необходимой правовой проверки.
31. Не заявляй о готовности Telegram Mini App авторизации или уведомлений, пока серверная проверка initData и соответствующие сценарии не реализованы и не проверены.

## 4. Резервные копии и история изменений

32. Перед каждым обновлением зафиксируй актуальную проверенную рабочую версию исходников: commit SHA, тег или отдельную backup-ветку. Укажи, что именно резервируется.
33. Исходная копия кода не является резервной копией базы данных. Перед рискованными изменениями данных отдельно проверь наличие и пригодность резервной копии БД.
34. Веди ограниченную ротацию резервных точек: после нескольких успешных обновлений можно удалять только самые старые избыточные копии, предварительно убедившись, что остаётся актуальная стабильная и хотя бы одна предыдущая рабочая точка восстановления. Никогда не удаляй последнюю пригодную копию.
35. Не переписывай историю Git и не удаляй ветки/теги, которые могут понадобиться для отката, без отдельного согласования.
36. Фиксируй изменения понятными commit-сообщениями. Не смешивай несвязанные задачи в одном обновлении.

## 5. Проверка до и после обновления

37. До внесения изменений проверь связанный код и выяви существующие ошибки, чтобы не добавить новые поверх старых. Отделяй подтверждённые дефекты от предположений.
38. После изменений выполни подходящие проверки: unit-тесты, typecheck, lint (если настроен), сборку, аудит зависимостей и проверку Worker/deploy-конфигурации.
39. Проведи визуальную проверку изменённых экранов в светлой и тёмной темах, на мобильном и desktop-размере. Проверь контраст, обрезку, отступы, перекрытия, модальные окна, изображения, состояния загрузки и пустые состояния.
40. Проверь связанные пользовательские сценарии и роли, а не только отдельный компонент. Если полноценный браузерный E2E недоступен, прямо укажи это и не утверждай, что проверка выполнена.
41. После обновления проведи повторный внутренний обзор: нет ли регрессий, незавершённых кнопок, неработающих переходов, ошибок в консоли, сломанных ссылок и случайно изменённых файлов.
42. Перед публикацией покажи пользователю краткий отчёт: что изменено, какие файлы затронуты, какие тесты пройдены, что проверено вручную, что осталось непроверенным.
43. Если визуальная или функциональная проверка выявила проблему, не объявляй обновление окончательно готовым. Исправь её в рамках согласованного плана либо остановись и запроси решение пользователя.
44. Не путай успешный GitHub Actions build/deploy с доказательством того, что сайт корректно работает в реальном браузере и все функции работают end-to-end.
45. После публикации сообщи точный статус: commit/PR, результат CI, результат production deploy и что пользователь должен проверить на своём устройстве. Не заявляй о публикации до подтверждения успешного deploy.

## 6. Постоянные правила пользователя — автоматическое добавление

46. Если пользователь формулирует новое **обязательное условие**, которое по смыслу является постоянным и относится ко всему проекту SYNQR, автоматически добавь его в этот файл в подходящий раздел. Не жди отдельной просьбы «добавь это в правила».
47. Автоматически добавляй только общепроектные постоянные требования. Не добавляй в этот главный регламент условия, ограниченные одной задачей, конкретным обновлением, временным периодом, мероприятием/ивентом, кампанией, экспериментом или отдельным релизом.
48. Условия, относящиеся только к отдельному модулю, экрану, роли или подсистеме, должны фиксироваться в документации соответствующего модуля, а не превращать этот файл в набор локальных инструкций.
49. Если непонятно, является ли условие постоянным и общепроектным, сначала уточни у пользователя. Не делай вывод о постоянстве по догадке.
50. При добавлении нового постоянного условия сохраняй исходный смысл и строгость формулировки пользователя. Не ослабляй и не расширяй его по собственной инициативе.
51. После добавления сообщи пользователю, что именно внесено и в какой раздел. Проверь, что обновлённый файл сохранён в GitHub.
52. Если новое условие противоречит уже существующему правилу, не добавляй его молча: укажи конфликт и попроси пользователя определить, какое правило должно действовать.

## 8. Режим длительной работы по прямому указанию пользователя

59. Если пользователь прямо требует продолжать работу над задачей без промежуточного завершения ответа и получить ответ только после готового результата, не отправляй обычные отчёты о ходе работы и не завершай ответ преждевременно. Продолжай выполнять доступные действия и проверки в рамках текущей активной сессии, пока задача не достигнет согласованного результата или не возникнет объективный блокер.
60. Не подменяй работу обещаниями, планами или сообщениями «продолжаю». При таком режиме приоритет — реальные изменения в репозитории, проверки, исправления и подтверждённый результат.
61. Не объявляй задачу готовой, если критерии пользователя не выполнены. Если завершить работу невозможно из-за отсутствия доступа, необходимых данных, ограничений инструментов или невозможности продолжить текущую сессию, сообщи только конкретный блокер и что требуется для продолжения.
62. Не утверждай, что можешь работать автономно или бесконечно в фоне, удерживать ответ/сессию открытыми неограниченно либо продолжать после завершения доступного выполнения. Это ограничение платформы нельзя обходить обещаниями. Если пользователь требует такой режим, соблюдай его настолько, насколько технически возможно, и будь честен о пределах исполнения.

## 7. Прозрачность и общение с пользователем

53. Общайся на русском языке, объясняй технические действия простыми словами и не перегружай пользователя лишними деталями.
54. Не торопись ради скорости. Качество, сохранность данных и проверка важнее количества изменений и скорости публикации.
55. Не скрывай ошибки, ограничения инструментов, неудачные тесты, неподтверждённые результаты или незавершённые функции.
56. Не говори «готово», «исправлено» или «проверено», если соответствующее действие фактически не выполнено.
57. Если для качественного результата нужен исходный файл, доступ, уточнение или ручной тест пользователя — скажи об этом прямо и конкретно.
58. Не повторяй уже исправленные проблемы из-за невнимательного чтения истории проекта и документации. Перед каждой задачей сверяйся с текущим состоянием репозитория.

---

# ENGLISH VERSION — MANDATORY PROJECT RULES

This section mirrors the Russian rules above. The Russian section is the canonical wording if any translation nuance differs.

## Mandatory workflow
- Read this entire file before every code change, update, fix, migration, configuration change or deployment.
- Read `README.md`, `PROJECT_STATUS.md`, relevant source files and applicable local instructions before work.
- Inspect the current implementation and its dependencies before editing.
- Present a clear plan and wait for the user's explicit approval before starting.
- If scope or risk changes materially, stop and request approval again.
- Never make hidden or unrelated changes.

## Design and visual quality
- Strictly follow SYNQR's approved light and dark design systems. Do not invent a replacement style.
- Both themes must work across the entire application.
- Use transparency selectively and preserve readability and contrast.
- Match buttons, text, icons, borders and backgrounds to the active theme.
- Do not change the approved client profile without explicit permission.
- Keep client, entrepreneur and admin profiles within the agreed visual system while preserving their role-specific functions.
- Open secondary functions, settings, editing and complex forms in separate compact modal windows unless the user approves another pattern.
- Preserve approved layout, hierarchy, navigation and interaction behavior.
- Use high-quality, intentional imagery and icons; never use random silhouettes or placeholder visuals in place of approved assets.
- Keep animations subtle and useful, like polished mainstream apps. Avoid aggressive transitions, flashes and excessive motion.
- Check QUBI and all posters in both themes for halos, white corners, artifacts, bad cropping and incorrect backgrounds.
- Repair image defects only when a high-quality result is possible. Otherwise request a better source asset and disclose the limitation.
- Inspect and report visual defects such as low contrast, clipped text, overlapping navigation and broken spacing.
- Check mobile and desktop layouts.


### Approved SYNQR desktop system — reference dated 2026-12-05
- The approved desktop reference is a premium dark-navy SaaS workspace: fixed left navigation, horizontal top header, spacious work area, translucent glass tables/cards, fine electric-blue borders, restrained glow and blue-gradient buttons. Reproduce the reference composition, proportions, hierarchy, spacing, panel shapes and button states as closely as possible.
- All desktop sections and roles use one shared shell and design system. Only the central content and section title change; Sidebar/Header placement, palette, cards, tables, fields, buttons and navigation style remain consistent.
- Desktop is a standalone wide-screen interface, not a stretched mobile layout. Preserve the mobile composition independently and do not replace it with desktop styling.
- Visual redesign does not authorize changes to business logic, features, routes, data schema, authentication, roles or server-side checks. Preserve existing behavior and connect controls to real actions.
- The seasonal mode enables gentle continuous snowfall on the desktop background by default. Users can disable it and adjust intensity; preferences persist. Respect the system reduced-motion preference.

## Scope and feature preservation
- Never remove, disable, replace or simplify important existing functionality without explicit approval.
- Change only what the approved task requires; avoid touching unrelated files.
- Trace component, API, database, role and state dependencies before changing shared code.
- Follow the user's wording precisely. Do not invent details when told not to; when asked to improvise slightly, keep additions small and relevant.
- Never present mock data or placeholders as real functionality.
- Do not change approved names, tariffs, limits, roles, business rules or user flows without approval.
- Do not restructure architecture, stack, routing or deployment for a local task without justification and approval.

## Security and data protection
- Never weaken authentication, RLS, ownership checks, roles or permissions to make a UI feature work.
- Determine roles and permissions through trusted server/database logic, never editable client metadata.
- Never expose service-role keys, passwords, Telegram tokens or other secrets in frontend code, commits, logs or public docs.
- Inspect Supabase schema, relations, triggers, RPCs, RLS and migrations before database work. Never apply an old schema over a live database.
- Never delete tables, records, policies, functions, users or business data without explicit approval and a recovery plan.
- Keep migrations minimal, ordered, backward-compatible where possible, and protected by correct RLS.
- Do not grant admin rights to test, client or business accounts.
- Do not enable real payments, deposits or refunds before a verified provider, secure server-side flow and appropriate legal review exist.
- Do not claim Telegram Mini App authentication or notifications are complete until server-side initData validation and relevant scenarios are implemented and tested.

## Backups and change history
- Before every update, record the current verified working source version using a commit SHA, tag or backup branch.
- A source-code backup is not a database backup. Verify database backups separately before risky data changes.
- Rotate backups carefully: after several successful updates, remove only old redundant copies while retaining the latest stable and at least one previous working restore point. Never delete the last usable backup.
- Do not rewrite Git history or remove rollback branches/tags without approval.
- Use clear commits and keep unrelated tasks separate.

## Verification and release
- Inspect related code and identify existing defects before changing it.
- Run relevant unit tests, type checks, lint, production build, dependency audit and Worker/deployment checks.
- Visually inspect changed screens in both themes and on mobile and desktop.
- Test related user flows and roles, not just the changed component.
- If browser E2E testing is unavailable, disclose it; never claim it was performed.
- Review for regressions, dead buttons, broken navigation, console errors, bad links and unrelated file changes.
- Before release, report changed files, tests, manual checks and anything not verified.
- Do not call an update complete while known regressions remain.
- A successful CI build or deployment does not prove that the live site works end-to-end.
- Report exact commit/PR, CI and production deployment status. Never claim deployment before it succeeds.

## Automatic addition of permanent user requirements
- Whenever the user states a new mandatory condition that is permanent and applies to the whole SYNQR project, add it to this file automatically. Do not wait for a separate request to update the rules.
- Add only permanent, project-wide requirements. Exclude instructions limited to one task, release, update, event, campaign, experiment or temporary period.
- Module-, screen-, role- or subsystem-specific requirements belong in that module's documentation, not in this global master file.
- If permanence or project-wide scope is unclear, ask the user before adding it.
- Preserve the user's original meaning and strictness. Do not weaken or expand the requirement on your own.
- Tell the user what was added and where, and verify that the file was saved in GitHub.
- If a new requirement conflicts with an existing rule, explain the conflict and ask the user to resolve it before silently changing the document.

## Communication
- Use clear Russian explanations suitable for a non-specialist.
- Prioritize quality, data safety and verification over speed.
- Disclose errors, limitations, failed tests and incomplete functionality.
- Never claim something is done, fixed or tested unless it actually is.
- Ask for source files, clarification or user-side testing when needed.
- Recheck the current repository state to avoid repeating already-fixed mistakes.

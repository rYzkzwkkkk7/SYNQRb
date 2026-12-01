update public.subscription_plans set
  price_rub=0, max_services=3, max_employees=1, max_promos=1,
  features=E'Публичная страница бизнеса\nSmart Link и QR-код\nОнлайн-запись и базовые уведомления\nДо 3 услуг · 1 сотрудник · 1 акция'
where plan='FREE';
update public.subscription_plans set
  price_rub=299, max_services=20, max_employees=5, max_promos=5,
  features=E'Всё из FREE\nДо 20 услуг · 5 сотрудников · 5 акций\nРасширенное оформление страницы\nБазовая аналитика записей'
where plan='START';
update public.subscription_plans set
  price_rub=699, max_services=80, max_employees=20, max_promos=20,
  features=E'Всё из START\nДо 80 услуг · 20 сотрудников · 20 акций\nРасширенная аналитика\nИнструменты продвижения и работы с клиентами\nПриоритетная поддержка\nSecure Booking — после подключения платёжного провайдера'
where plan='PRO';
update public.subscription_plans set
  price_rub=1490, max_services=999, max_employees=999, max_promos=999,
  features=E'Всё из PRO\nДо 999 услуг · 999 сотрудников · 999 акций\nРасширенные инструменты команды\nИнструменты управления группой CLUSTER\nПриоритетная поддержка\nSecure Booking — после подключения платёжного провайдера'
where plan='BUSINESS';

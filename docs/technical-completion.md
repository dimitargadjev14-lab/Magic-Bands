# Техническо довършване — 2026-11-30

Обхватът е седемте приети технически задачи след одита. SSR prefetch/hydration,
нормализирането на останалите търговски таблици и production приемането са отделни
задачи. `main` и legacy `index.html` остават непроменени.

## Архитектура

Многoоперационните application services са разделени на именувани use-case функции.
Nest facades свързват зависимостите и делегират; бизнес операциите са в use cases.
SessionReader, CartQuoter и DeliveryQuoter са application ports с DI bindings.
Междумодулните зависимости използват публични exports: `public.ts` за application,
`public-module.ts` само за module wiring и `public-infrastructure.ts` само между
infrastructure adapters. Quality gate проверява границите, циклите и размерите;
facades/use cases запазват лимита от 220 реда. Транзакциите, locks, revision checks,
shipment reconciliation и idempotency остават в съществуващите адаптери.

## Checkout и собственост

Неприключената форма се пази в sessionStorage за конкретния профил и раздел.
Refresh/back и изтичане на сесията запазват полетата; inline входът позволява
повторна проверка, без автоматично изпращане на поръчка. Изричният logout изчиства
формите, а грешка в browser storage блокира небезопасно продължаване.

Публичните номера са `MB-000001` и нагоре, с PostgreSQL sequence и UNIQUE constraint.
Миграцията е additive, включително за съществуващите записи. UUID остава вътрешният
идентификатор. Номерът е за показване/търсене и Еконт, а не за авторизация; пропуски
в последователността са допустими.

Гост-поръчката се добавя към профил само при изрично действие, валидна потвърдена
сесия, съвпадащ нормализиран имейл и оригиналния capability key от същия раздел.
Ключът не се поставя в URL и се пази само като hash в базата. Row lock защитава
конкурентно присвояване; повторението е идемпотентно с един audit запис. Не се
променят наличности, плащания или известия. Без ключа няма автоматично присвояване
само по имейл; няма bulk claim на стари поръчки.

## Езици и тестова изолация

Споделени Intl formatters обслужват UI и поръчковите имейли: BG/EN валута и дати,
винаги Europe/Sofia с DST. Числата за брой/страница минават през i18n formatter;
стойностите в числови inputs остават машинно четими.

Всеки Playwright сценарий започва с reset на локалната `magic_bands_test`, fixtures
с детерминирани IDs и изчистени rate-limit counters. Браузърите се изпълняват
последователно с един worker: този reset модел не позволява споделена база между
паралелни workers. Fixtures тестът нарочно замърсява settings/catalog и достига
HTTP лимита, после доказва reset-а. Реалните HTTP лимити не се увеличават.

Test controls се добавят само от E2E bootstrap, проверяват името/host на тестовата
база и не присъстват в нормалния HTTP bootstrap. Outbox worker се задейства изрично
в тестовете, за да няма състезание с reset. Mailpit се използва само локално;
търсенето на auth писма игнорира стари изпълнения и допуска бавен отговор на sink-а.

Нови/разширени workflows: register → verify → login → purchase → history → logout;
реално изтекла DB сесия и UI recovery; guest claim; последен superadmin; back/refresh;
mail outage, durable retry и липса на повторно изпращане при следващо worker изпълнение.
Тестът за mail outage е за известен отказ преди доставяне; не доказва exactly-once
при неясен SMTP резултат. Production проверката на този случай остава отворена.

## Проверка

`pnpm verify:full` е успешен: format/lint/typecheck/quality/build, 332 unit теста
в 83 suites с 100% statements/branches/functions/lines, 9 PostgreSQL integration
теста и 140 Playwright проверки (33 × четири браузъра + 8 staging-access).
Няма retries, skipped tests, свит coverage обхват или нови ignore директиви.
Локалната база е мигрирана без reset/seed; staging/production не са мигрирани
като част от тази промяна.

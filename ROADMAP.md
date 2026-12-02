# Magic Bands — roadmap за пълния e-commerce рефакторинг

Актуализация: 2026-11-30. Основните P0–P5 функции са реализирани; техническата сверка открива оставащи архитектурни и E2E задачи. P6 има работещ staging, проверени архиви и приемателни сценарии. Production release остава отворен. Branch protection остава задача за собственика.

Този файл е работният списък за проекта. Отбелязваме задача като завършена само
след реализация и съответната проверка. Покритието и CI правилата по-долу са
изисквания за реализация, а не твърдение, че текущият HTML прототип ги изпълнява.

## 1. Приети решения и обхват

- [x] Next.js + React + TypeScript за магазина и администрацията.
- [x] NestJS + REST API за бизнес логиката.
- [x] PostgreSQL + Prisma за данните и миграциите.
- [x] Двуезично приложение: български (`bg`) и английски (`en`), с български по подразбиране.
- [x] Избрана тема: Frontkit / Ember (безплатният MIT starter), потвърдена след локален преглед. Визуалната основа е интегрирана; продуктовите/checkout/admin екрани следват съответните етапи.
- [x] Административен панел с отделни роли `admin` и `superadmin`; клиентска роля `customer`.
- [x] Feature-based организация, малки файлове, повторно използваеми компоненти и DRY.
- [x] Frontend state management; без API заявки директно от компоненти.
- [x] 100% unit coverage: statements, branches, functions и lines на новия изпълним код.
- [x] Playwright E2E за реализираните основни workflows, включително грешки и възстановяване.
      Непокритите части от пълната приемателна матрица са в раздел 7.
- [x] Първа версия: само наложен платеж (COD).
- [x] Stripe е отложен; по последващо решение Еконт JSON API влиза в P4.
- [x] Доставка в цяла България до офис или адрес; клиентът плаща калкулираната от Еконт цена.
- [ ] Уточняване на готови наличности срещу изработка по поръчка и срокове.
- [x] Инвентаризация и проверен експорт на реалните Firebase данни и профили.
      Legacy security rules не са одитирани; cutover трябва да прекрати старите записи.
- [x] Избор на staging хостинг и storage: Railway + Cloudflare R2; защитен Mailpit.
- [ ] Избор и проверка на production доставчик за транзакционни имейли.

Решение от 2026-11-29: новата автентикация е изцяло NestJS + PostgreSQL, без Firebase.
Профилите, password hashes, роли, еднократни токени и сесии се управляват от новото API.
Firebase остава само източник за бъдеща миграция на legacy данните и профилите.
Потребителят посочи [конзолата на magic-bands](https://console.firebase.google.com/project/magic-bands/overview)
и достъпът е проверен през Console и официалния CLI на 2026-11-30.
Експортирани са 5 Auth профила и 1 поръчка; планът е в `docs/legacy-account-order-migration.md`.
Петте профила са импортирани като `customer` в local и staging; за вход се задава нова парола.
Старата поръчка е изключена по решение на потребителя; production импортът остава отворен.

## 2. Git workflow

- [x] Проверено чисто локално хранилище и актуален `origin/main`.
- [x] Създаден локален `dev` от `a8a5d34e56cd9cf5e51f75db60c8f468ca61b8da`.
- [x] Публикуван `dev` в GitHub.
- [x] Създаден отделен `codex/refactor-roadmap` от `dev` за този документ.
- [ ] Настройване на branch protection/rulesets и задължителните CI проверки след основата.
- [ ] Финален release PR от `dev` към `main` след изпълнение на release checklist-а.

Правила:

1. `main` запазва текущия магазин до завършване на рефакторинга.
2. `dev` е интеграционният бранч за новото приложение.
3. Всяка функционалност, поправка и инфраструктурна промяна започва от актуален
   `dev` в собствен `codex/<feature-name>` бранч.
4. Feature бранчовете се мърджват в `dev`; целта на feature PR е `dev`.
5. След въвеждане на CI мърджовете минават през PR с всички задължителни проверки.
6. Roadmap задачите и тестовете се обновяват в същия feature бранч.
7. Преминаването към `main` е нормален release merge със запазена история,
   без force push или изтриване на историята.
8. Production deployment остава отделен от feature/staging deployment.

## 3. Какво взаимстваме от LevelUpMethod

Прегледана локална версия: `15f311d0ded67929e74fcaa4c7c5a7e5b7c98ac8`.
Източник: `/Users/lyubomirgadzhev/workspace/LevelUpMethod`.

| Източник                                                       | Подход за Magic Bands                                                                                                |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `packages/eslint-config/base.mjs`                              | Strict TypeScript, type imports, без explicit any и необработени promises; complexity 15, max-depth 4, max-params 5. |
| `packages/eslint-config/frontend.mjs`                          | Забрана на HTTP от UI; разширяване до всички UI и server route файлове.                                              |
| `packages/eslint-config/backend.mjs`                           | Controllers не импортират Prisma или infrastructure.                                                                 |
| `scripts/quality/validate-architecture.mjs`                    | Граници между features и слоеве; domain без NestJS/Prisma; публични feature exports.                                 |
| `scripts/quality/validate-file-size.mjs`                       | Проверими лимити за размер според ролята на файла.                                                                   |
| `.prettierrc.json`                                             | printWidth 100, singleQuote, trailingComma all.                                                                      |
| `apps/patient-app/src/features/commerce/`                      | Facade hooks → query/mutation state → repository → API client.                                                       |
| `apps/patient-app/jest.config.cjs`, `apps/api/jest.config.cjs` | Jest и четири coverage прага от 100%; разширен обхват тук.                                                           |
| `apps/admin-app/jest.config.cjs`                               | jsdom и UI component tests.                                                                                          |
| `playwright.config.ts`                                         | Реален build, desktop/mobile сценарии, trace при неуспех.                                                            |
| `.github/workflows/ci.yml`, `package.json`                     | Отделни lint, typecheck, quality и test стъпки; добавяне на задължителни coverage/E2E gates.                         |

Важна разлика: LevelUpMethod изключва част от UI файловете и backend entry/module/DTO
файловете от coverage, а разгледаният CI пуска unit tests без пълния coverage/E2E gate.
Тези ограничения не се пренасят. Не копираме Expo/mobile или специфичните му бизнес
скриптове. Адаптираме правилата към Next.js и двата Magic Bands интерфейса.

## 4. Архитектура и state management

```text
apps/
  web/
    app/                         тънки маршрути и layout-и
    src/features/<feature>/
      components/                презентационни компоненти
      screens/                   композиция на feature екрана
      hooks/                     facade към state и actions
      store/                     Zustand: локален приложен state
      queries/                   TanStack Query: server state и mutations
      api/                       repositories
      index.ts                   публичен feature интерфейс
    src/shared/                  конкретни споделени UI и инфраструктурни модули
  api/src/modules/<feature>/
    api/                         controllers и DTO
    application/                 use cases и store/repository interfaces
    domain/                      бизнес правила
    infrastructure/              Prisma stores и външни adapters
packages/
  contracts/                     споделени API договори и validation schemas
  api-client/                    един HTTP transport
  ui/                            използваеми от магазина и админа компоненти
  eslint-config/
  typescript-config/
e2e/                             Playwright workflow тестове и fixtures
scripts/quality/                 architecture, size и E2E manifest проверки
infra/                           локална инфраструктура и deployment настройки
```

### Frontend

- [x] Zustand stores за количка, конфигуратор и споделено UI състояние.
- [x] TanStack Query за server state: cache, loading/error, invalidation и mutations.
- [x] Компонентите използват facade hooks/selectors/actions; не извикват repositories,
      API client, `fetch`, Axios, Firestore или backend директно.
- [x] HTTP е само в API transport слоя, достъпен през feature repositories.
- [x] Zustand stores не правят HTTP; facade координира local state и query/mutation слоя.
- [x] Server state не се дублира в Zustand. Локален `useState` е позволен за
      краткотрайни полета и визуално поведение, без втори източник на бизнес данни.
- [ ] SSR/SEO зареждането използва отделен feature loader и request-scoped QueryClient
      за prefetch/hydration; route/component файловете не правят директни заявки.
- [x] Няма глобален server singleton store с клиентски данни между SSR заявки.
- [x] Изчистване на потребителски caches при logout/смяна на профил; без локално
      запазване на администраторски списъци с лични данни.
- [x] Проверки за imports, включително aliases и относителни paths, забраняват
      заобикаляне на слоевете; negative fixtures доказват, че забраните работят.

### Backend

- [x] Controller → application use case → store interface → Prisma implementation.
- [x] Backend store означава persistence abstraction, а не глобален in-memory frontend store.
- [x] PostgreSQL е източникът на истина; бизнес state преходите се валидират в domain/application.
- [x] Цени, наличности, права и статуси се проверяват на сървъра.
- [x] Транзакции и ограничения в базата защитават конкурентни поръчки.
- [x] Domain не зависи от NestJS/Prisma; architecture gate и negative fixtures.
- [x] Именувани еднооперационни use-case функции; DI facades само свързват и делегират.
- [x] Споделяме договори и чисти функции; не изнасяме database модели към frontend.

### Размер и DRY

| Роля                                | Максимум редове |
| ----------------------------------- | --------------: |
| Route / screen                      |             250 |
| UI component                        |             200 |
| Facade hook / Zustand store / query |             180 |
| Frontend repository                 |             220 |
| Controller                          |             180 |
| Application service                 |             220 |
| Store interface                     |             150 |
| Infrastructure store                |             280 |
| Mapper                              |             180 |
| DTO                                 |             250 |
| Test / E2E spec                     |             500 |
| Друг ръчно написан source файл      |             250 |

- [x] Автоматична проверка на лимитите върху форматирани файлове, включително shared code.
- [x] DRY за повтарящи се бизнес правила, форматиране и UI; конкретно именувани модули.
- [x] Локалният TypeScript dependency graph няма цикли; quality gate с negative fixtures.
- [x] Frontend cross-feature imports минават през публични exports с architecture gate.
- [x] Backend cross-module dependencies през публични interfaces вместо concrete application файлове.
- [x] Без безразборни `utils.ts`, `helpers.ts` и многофункционални services.
- [x] Generated code се отличава от ръчно написания и не се редактира ръчно.

## 5. Тестова политика и Definition of Done

- [x] Jest unit tests за web, api и всички споделени изпълними packages.
- [x] React Testing Library + jsdom за компоненти, hooks, взаимодействия и accessibility states.
- [x] Unit coverage 100% за statements, branches, functions и lines във всеки package,
      с проверка по файл; откриват се и source файлове, които никой тест не импортира.
- [x] В обхвата са компоненти, stores, queries, repositories, controllers, validation,
      guards, adapters, runtime wiring, server loaders и собствените quality scripts.
- [x] Извън coverage са само тестовете/fixtures, генериран или vendor код,
      декларации без runtime код и статични assets. Без изключване на ръчно написана
      логика, `istanbul ignore` или стесняване на glob-овете за достигане на процента.
- [x] Старият `index.html` е обозначен legacy в README и не е route/asset на Next build.
      Самият файл остава непроменен до release; production artifact се проверява отново при cutover.
- [x] Integration tests с изолирана PostgreSQL база за миграции, constraints,
      транзакции, конкуренция и persistence; те допълват unit coverage.
- [x] Playwright срещу реалните web + API + PostgreSQL, не само mocked API.
- [x] Изолирани PostgreSQL тестови профили, локален Mailpit mail sink и тестов storage;
      без production клиенти, имейли, данни и реални куриерски операции.
- [x] Детерминирани E2E fixtures и reset преди всеки сценарий; един worker, изолирана тестова база.
- [x] Desktop и mobile Chromium, плюс критичните покупки в Firefox и WebKit.
- [x] E2E manifest свързва всеки workflow с конкретни test IDs и проверява липсващи сценарии.
- [x] Тестове за грешки, права и възстановяване, а не само happy path и snapshots.
- [x] CI на PR към `dev`/`main` и push към `dev`: format, lint, typecheck,
      architecture, file-size, unit coverage, integration, build и Playwright.
- [x] Coverage reports, E2E traces и screenshots се пазят като CI artifacts.
- [x] Няма тихо пропуснати тестове; повторенията не прикриват нестабилни критични сценарии.

Feature е готов само когато има приемателни критерии, реализация, всички приложими
проверки са зелени и roadmap-ът е актуализиран. 100% coverage е минимална техническа
граница; смислените assertions и E2E сценарии проверяват бизнес поведението.

## 6. Етапи на изпълнение

### P0 — основа и quality gates (`codex/project-foundation`)

- [x] pnpm workspace + Turborepo, Next.js, NestJS, strict TypeScript и lockfile.
- [x] Локална PostgreSQL среда, `.env.example`, safe seeds и документация за старт.
- [x] Адаптирани lint/format/architecture/file-size правила от LevelUpMethod.
- [x] Jest, UI test setup, coverage gates и Playwright инфраструктура.
- [x] Първи реален вертикален smoke scenario: web → facade/query → API → database.
- [x] CI pipeline и negative fixtures за архитектурните правила.
- [x] Първо успешно GitHub CI изпълнение: [run 46271611712](https://github.com/dimitargadjev14-lab/Magic-Bands/actions/runs/46271611712).
- [ ] Branch protection от собственика — не може да се приложи с наличния Write достъп.
- [x] Разделени development/test среди и staging/production templates (без deployment).

### P0.5 — двуезичност и тема

Изпълнява се след основата и преди P1/P2, за да не преработваме по-късно
продуктови полета и всички компоненти. По изрично уточнение от потребителя
езиците използват едни и същи URL-и, без `/bg` и `/en` и без навигация при превключване.

#### Двуезична основа (`codex/i18n-foundation`)

- [x] i18next + react-i18next, със самостоятелна инстанция за всяко provider дърво/SSR заявка.
- [x] Поддържани локали `bg` и `en`, с български по подразбиране и един URL за двата езика.
- [x] Превключвател без reload/навигация; запазени URL, филтри и query cache. Cookie запомня езика и определя SSR езика при следващо посещение.
- [x] Преводни речници по namespaces, unit gate за еднакви ключове и непразни стойности; fallback към BG.
- [x] Преведени видими текстове, error/loading/empty състояния и accessibility labels на текущия каталог. Validation текстовете се добавят с бъдещите форми.
- [x] Локализирани цени; валутата остава EUR.
- [x] Локализирани дати в order list/detail и role audit.
- [x] Общи BG/EN Intl формати за суми/дати в UI и имейли; Europe/Sofia с DST, i18n числа.
- [x] ProductTranslation таблица за BG/EN имена с миграция на съществуващите BG имена.
      Каталогът връща двата превода заедно: един locale-independent cache, без заявка при превключване;
      липсващ превод показва основното име. Търсенето съвпада по всички имена и запазва избрания филтър.
- [x] Разширяване на модела с преведени описания/категории в P1/P2. Ако бъдещ API връща
      само един език, неговите query keys задължително включват locale.
- [x] Локализирани title/description и `html lang`; един canonical URL и sitemap запис.
      Няма hreflang към дублирани URL-и: езиците не са отделни индексирани страници.
- [x] Locale в профила и BG/EN имейли за потвърждение/reset.
- [x] Locale snapshot в `ShopOrder.input`; order mailer използва запазения език.
- [x] Финална проверка: 100% unit coverage и Playwright за двата езика,
      същия URL, превключване, refresh, fallback и еднакво поведение на каталога.

#### Проучване и интеграция на тема (`codex/storefront-theme`)

- [x] Първоначално сравнение на две безплатни теми с официални източници и MIT лиценз: [theme shortlist](docs/theme-shortlist.md).
      Nuvi има live demo; за безплатния Frontkit е наличен screenshot, свързаното live demo включва платени екрани.
- [x] Проверка, че лицензът разрешава търговска употреба и адаптация;
      отделна проверка на снимки, шрифтове, икони и нужната attribution.
- [x] Оценка на мобилното оформление, достъпността, лекотата и съвместимостта с
      React/Next.js; избягване на теми, чиято нужна функционалност е зад платен upgrade.
- [x] Избор: Frontkit / Ember — одобрен от потребителя; Next.js основа без зависимост от външен backend. [Източници и решение](docs/theme-shortlist.md).
- [x] Запис на MIT notice и лицензите на използваните зависимости/assets при интеграцията.
- [x] Превръщане на темата в дизайн токени, shared UI и малки feature компоненти;
      без монолитно копиране, директни API заявки или втори state management слой.
- [x] Интеграция на header/footer, навигация, language switcher, каталог и продуктови карти;
      следващите продуктови/checkout/admin екрани използват същата компонентна основа.
- [x] Проверка с BG/EN текстове, дълги имена, loading/error/empty състояния и keyboard navigation.
- [x] Responsive/browser проверки и актуализирани unit/E2E тестове без сваляне на coverage.

Внедрен обхват, произход и лицензи: [Frontkit integration](docs/frontkit-integration.md).
Каталогът използва реални продуктови снимки от P2; продуктите без снимка запазват обозначена илюстрация.

### P1 — данни, идентичност и права (`codex/data-auth`)

- [x] Prisma модели/миграции за products, variants, media, customers, roles, orders, outbox и audit.
- [ ] Довършване на планирания модел за inventory, order items, payments и shipments:
      текущо variant stock, JSON snapshots и order status полета; отделни таблици не са реализирани.
- [x] UUID идентификатори; order UUID е текущият уникален видим номер.
- [x] Отделен удобен публичен номер на поръчката.
- [x] Парични стойности в цели центове + валута; order item snapshots в server quote.
- [x] Собствена NestJS + PostgreSQL автентикация: профили, scrypt password hashes, роли `customer`, `admin`, `superadmin`.
- [x] Сървърни сесии с хеширан токен, HttpOnly/SameSite cookie и Secure в production; Origin защита за записващи заявки.
- [x] Еднократни 30-минутни линкове за потвърждение/reset; reset отнема всички сесии. Локални имейли през Mailpit.
- [ ] Конфигуриране и проверка на реален email доставчик преди production deployment (виж P6).
- [x] Сървърна permission матрица и guards: `admin` управлява каталог, наличности и поръчки;
      `superadmin` има тези права плюс управление на административни акаунти, роли и системни настройки.
- [x] Само `superadmin` може да дава/отнема административни права; без самоповишаване
      чрез регистрация, профил или подправена API заявка.
- [x] Контролирано първоначално създаване на superadmin, защита на последния активен
      superadmin и audit log за промени на роли/права. Промените важат и за активни сесии.
- [x] Login/register/verification/reset-password/logout workflows.
- [x] Guest capability identity и свързване на authenticated покупка чрез server session.
- [x] Защитено последващо свързване на guest покупка с профил; без присвояване само по имейл.
- [x] Rate limits и server validation за auth/profile endpoints; регистрацията не приема роли.
- [x] Забрана за достъп до чужда поръчка при реализацията на P4/P5.

### P1.5 — административен панел (`codex/admin-panel`)

- [x] Собствен панел `/admin` с BG/EN, layout, навигация и достъп за `admin`/`superadmin`.
- [x] Отделни feature модули за администрация и настройки; реален преглед на броя продукти.
- [x] Продуктов CRUD в панела с P2: създаване, редакция, публикуване и архивиране.
- [x] Управление на поръчки в панела с P5, без фиктивни работещи екрани.
- [x] Superadmin екрани за търсене на профили, управление на роли и последните 20 промени.
- [x] Първа системна настройка: публичен имейл за контакт, потвърдена от потребителя;
      запис в PostgreSQL и връзка в долната част на магазина. Празна стойност скрива връзката.
- [x] Видимост на менюта и действия според правата, плюс независима API авторизация за всяко действие.
- [x] Facade hooks → query/mutation → repository; малки shared UI компоненти от избраната тема.
- [x] 100% unit coverage на guards, policies, state и UI; Playwright за позволен и забранен достъп.
- [x] Отнемането на роли важи за активни сесии; частните caches се изчистват при смяна на роля.
- [x] Непотвърдени/деактивирани профили не получават административни права;
      последният активен superadmin е защитен.

Проверено с `pnpm verify:full`: 138 unit теста, 100% statements/branches/functions/lines,
3 PostgreSQL integration сценария и 52 Playwright теста в четирите браузърни проекта.
Всеки браузърен проект стартира собствен API процес за изолиран rate-limit бюджет.
Настройките за доставка и плащане следват checkout. Първият superadmin се активира
чрез изричния bootstrap за вече потвърден профил; няма автоматичен администраторски акаунт.
Подробности: [администрация](docs/administration.md).

### P2 — каталог и админ продукти (`codex/catalog`)

- [x] Начална страница, категории, търсене/филтри и индивидуални продуктови страници.
- [x] Варианти по размер/цвят, SKU, цени и готова/изработка по поръчка наличност.
- [x] Админ CRUD, архивиране вместо разрушаване на историята на продадени продукти.
- [x] Object storage uploads с ограничения за тип/размер и оптимизирани изображения.
- [x] Store/query слой за каталога; empty/loading/error/retry UI.
- [x] SEO metadata, canonical URLs и структурирани продуктови данни.

Проверено локално: 176 unit теста със 100% statements/branches/functions/lines,
4 PostgreSQL integration сценария и 60 Playwright проверки в четири браузърни проекта.
Администраторите създават продукти от `/admin/products`, включително BG/EN текстове,
варианти, снимки, цени и наличности. Подробности: [каталог](docs/catalog.md).

Продуктовият Firebase експорт съдържа 37 документа и 5 снимки. В локалната PostgreSQL
база са импортирани 4 публикувани продукта с наличност 1 и 33 непубликувани.
По изрично решение на потребителя празната наличност остава за уточняване;
не означава изработка по поръчка. Повторен импорт пропуска всичките 37 записа.

### P3 — конфигуратор и количка (`codex/customizer-cart`)

- [x] 20/40 ластика и позволени цветове, със сървърни правила за ценообразуване.
- [x] Съхраняване на избраната конфигурация като структурирани данни.
- [x] Zustand cart, quantities, remove/update и безопасно възстановяване след refresh.
- [x] Сървърна проверка на количката и уведомяване за променени цени/наличности.
      Преизчисляването и резервирането в checkout транзакцията следват с P4.
- [x] Валидация на изтрит/архивиран продукт, невалиден вариант и подправена цена.

Проверено: 192 unit теста със 100% statements/branches/functions/lines,
5 PostgreSQL integration сценария и 68 Playwright проверки в четирите браузърни проекта.
Има отделни Zustand stores за количката и избора на размер/цветове, versioned localStorage
с валидация и публичен сървърен quote без резервиране на наличност.
Цените следват legacy правилата: 20 ластика — 100 + 20 цента за цвят;
40 ластика — 150 + 40 цента за цвят. Осем позволени цвята, без дублиране.
Администраторът включва персонализация и изрично задава изработка по поръчка преди
публикуване. Импортираният персонализиран продукт остава чернова; 33-те непубликувани
продукта не са публикувани автоматично. Поправен е и конкурентен SKU запис:
два продукта не могат да презапишат един и същ вариант при едновременно създаване.
Подробности: [конфигуратор и количка](docs/cart.md).

### P4 — checkout и наложен платеж (`codex/checkout-cod`)

Потвърдено от потребителя на 2026-11-29: интегрираме [Еконт JSON API](https://ee.econt.com/services/)
сега, със собствен BG/EN checkout, доставка в цяла България до офис или адрес и
актуална калкулация за сметка на клиента. Теглото на една опакована гривна е **100 г**.
При повече гривни началната калкулация използва 100 г × количество; действителното
тегло на общата опаковка се проверява преди товарителница. Потребителят установи
съществуващ e-Econt профил и възстанови достъпа си. API достъпът и данните на
подателя още не са настроени; разработката започва в demo средата с ясно обозначени тестови данни.
Подател: собственикът; избран офис „София Стрелбище“, код **1171**,
ул. „Кестенова гора“ №21 (проверен в demo номенклатурата). Името, телефонът и
credentials се настройват локално на сървъра, не в Git. Production изисква
проверен API достъп. Изплащане на COD: **в брой в същия офис 1171**.
Товарителница се създава само след потвърждение на поръчката от администратор.

- [x] Guest и authenticated checkout с имена, телефон, имейл и данни за доставка.
- [x] Еконт adapter в NestJS: номенклатури за населени места/офиси и адресна валидация.
- [x] Сървърна калкулация на доставка с тегло, COD и валута EUR; без фиктивна фиксирана тарифа.
- [x] Ясно разграничени demo/production настройки; credentials остават само на сървъра.
- [x] Timeout/невалиден отговор от Еконт блокира потвърждението с възможност за повторен опит.
- [x] Отделни суми за артикули, доставка и крайно дължимо; само `cash_on_delivery`.
- [x] Server-side checkout, idempotency key и транзакционно резервиране на наличност.
- [x] Освобождаване на резервации при отказ/изтичане. Потвърден срок от потребителя:
      **24 часа за непотвърдена поръчка**, след което автоматична отмяна и освобождаване.
- [x] Отделни order/payment/shipment статуси и проверени допустими преходи.
- [x] Checkout създава COD като `unpaid` и не го отбелязва автоматично за платен.
      Отчитането на реално получените пари с права/audit trail е задача на P5.
- [x] Confirmation страница и автоматични имейли чрез надежден outbox/retry механизъм.

Реализирани са [checkout](docs/checkout.md) и [Еконт основата](docs/econt.md).
Проверено с `pnpm verify:full`: 221 unit теста, 100% по четирите coverage метрики,
6 PostgreSQL integration сценария и 84 Playwright проверки (21 във всеки браузърен проект).
Има отделни проверки за двама гост-клиенти за последна бройка, повторение след загубен
отговор, guest receipt след refresh, персонализирана поръчка от вписан клиент и Mailpit.
Production Еконт credentials/подател и товарителниците остават за следващия етап.

### P4.5 — пълноценна Frontkit интеграция и общ UI (`codex/ui-refresh`)

Приоритет преди P5, потвърден от потребителя: запазваме безплатния Frontkit,
но интегрираме пълноценно магазина, продукта и количката. Checkout и администрацията
се изграждат в същия стил; платените екрани не се копират.

- [x] Единни типография, контроли, разстояния, карти и responsive layout по Frontkit.
- [x] Каталог с филтри, сортиране и пагинация; продуктова галерия и ясна покупка.
- [x] Количка с продуктови редове и отделно обобщение; подреден checkout и профил.
- [x] Общ toaster за резултати от действия, BG/EN, затваряне и достъпни съобщения.
- [x] Валидация на полета и критични състояния остават видими при съответния контекст.
- [x] Общ data grid за административните списъци: филтри, сортиране, пагинация,
      общ брой, избор на брой редове, loading/error/empty състояния и mobile scroll.
- [x] Потребители, история на роли и продукти използват общия grid; P5 поръчките го преизползват.
- [x] Server-side филтриране/сортиране/пагинация за списъци, ограничени от API;
      без подвеждащи филтри само върху текущата страница.
- [x] Визуална проверка на desktop/mobile, BG/EN и клавиатура; 100% unit coverage,
      integration и Playwright проверки преди merge в dev.

Реализация и поведение: [UI refresh](docs/ui-refresh.md). Проверени: 231 unit теста
със 100% coverage, 6 PostgreSQL integration сценария и 88 Playwright проверки.
Финалната корекция на визуализирания размер в количката е проверена повторно с
`pnpm verify` и шестте desktop сценария за количка/checkout.

### P5 — обработка на поръчки и профил (`codex/order-management`)

- [x] Админ списък, филтри, детайл и история на поръчката.
- [x] Потвърждаване, подготовка/изработка, изпращане, доставка, отказ и връщане.
- [x] Еконт товарителница след администраторско потвърждение, проследяване и обработка на неясен резултат без сляпо повторно създаване.
- [x] Ръчно отчитане на COD получени суми и възстановявания с права и audit log.
- [x] Клиентски профил с история и детайл на собствените поръчки.
- [x] Защитен достъп за гост до поръчката; номерът ѝ сам по себе си не е авторизация.
- [x] Известия при промяна на статус: един outbox event при повторни бизнес заявки; SMTP е at-least-once (ограничението е документирано).

Реализация: [Order management](docs/order-management.md). Проверени: 246 unit теста
с четирите coverage метрики 100%, 7 PostgreSQL integration сценария и 92 Playwright
проверки в четири браузърни конфигурации. Финалната мобилна визуална корекция е проверена отделно.

### P6 — миграция и release (`codex/release-readiness`)

- [x] Same-origin `/api` proxy, вътрешен SSR API адрес и browser regression матрица.
- [x] Защитен staging режим: HTTPS/Secure cookies, demo-only Еконт, private media,
      отделна web парола и проверена Playwright матрица за достъпа.

- [x] Railway staging: отделни web/API/PostgreSQL и private Mailpit услуги; R2 за снимките.
      Защитен HTTPS адрес и проверка са описани в `docs/hosting.md`.
- [x] Закупен `goodlittlethings.cc`, Cloudflare DNS и проверен HTTPS към текущия staging (`docs/hosting.md`).
- [ ] Превключване на собствения домейн към production при финалния release.
- [x] Експорт и локален архив на Firestore `products`, оригинални снимки и SHA-256 manifest.
- [x] Пълен read-only Firestore/Auth експорт: 37 продукта, 1 поръчка, 5 профила; 43 JSON файла със SHA-256 проверка, извън Git.
- [x] Уточнен localStorage/IndexedDB обхват: потребителят потвърди, че няма локални поръчки за прехвърляне; браузърните хранилища не се експортират.
- [x] Отделен план за миграция на legacy профилите към native auth след проверка на експорта;
      без автоматичен импорт на административни права или допускане за съвместими password hashes.
- [x] Повторяем продуктов dry-run importer с legacy IDs, deduplication и отчет.
- [x] Customer importer и отчет: 5 профила в local + 5 в staging, само customer, UID mapping, dry-run и еднократно задаване на нова парола.
- [x] Старата поръчка е изключена от импорта по решение на потребителя; остава в архива/Firebase.
- [ ] Production импорт на профили след финален export и проверка за конфликти.
      Старата поръчка и оригиналните ѝ текстови items остават само в частния архив/Firebase;
      импортът им е извън обхват по решение на потребителя.
- [x] Миграция на 5 продуктови base64 изображения към локален S3 object storage.
- [x] Частен staging R2 bucket и копие на 5 изображения със запазени keys;
      обратно изтегляне и проверка на размер/SHA-256 — `docs/r2-staging-manifest.json`.
- [x] Ограничени R2 credentials и проверена HTTP връзка на NestJS media модула с R2;
      ключът е валиден до 30 декември 2026 г. — `docs/hosting.md`.
- [x] Инжектиране на R2 credentials в Railway staging API и публична HTTPS проверка на 5/5 SHA-256.
- [ ] Прехвърляне и проверка на снимките в избрания production object storage.
- [ ] Съпоставка на брой записи, суми, статуси, изображения и права след импорта.
- [x] Начален mobile/accessibility одит: 320/390 px, четими полета, уникални landmarks, grid overflow и търсене сред населени места с ограничен DOM (`docs/mobile-accessibility-performance.md`).
- [ ] Финален accessibility/mobile приемателен тест с реални устройства и screen reader — отложен по решение на потребителя.
- [ ] Production performance / Core Web Vitals.
- [x] SEO и системни страници: robots, canonical, sitemap, BG/EN 404 и безопасни error boundaries (`docs/seo-system-pages.md`).
- [ ] Финални условия, поверителност, доставка и връщане според реалния търговски процес.
      BG/EN работни чернови и липсващи данни: [търговски текстове](docs/legal/README.md).
      Няма определен продавач; текстовете не са публикувани. Онлайн функцията за
      законов отказ, трайното потвърждение и политиката за съхранение остават release задачи.
- [x] Staging: ежедневен шифрован PostgreSQL архив в R2, обратно изтегляне и проверен restore с еднакво съдържание на 14 таблици (`docs/operations.md`).
- [x] Staging: периодични HTTPS health/access проверки, безопасни API logs и проверени Railway email/in-app настройки за сривове.
- [ ] Production: независим външен мониторинг, аларма за остарял backup, проверена доставка на алармите и offsite копие на recovery key.
- [ ] Пълна E2E матрица и 100% unit coverage на release версията.
- [ ] Live Еконт приемане: реален профил, товарителница/печат, цена при изпращане и проследяване.
- [ ] Production email доставка и дедупликация при неясен SMTP резултат.
- [x] Staging: гост → COD покупка до офис през demo Еконт → администраторско потвърждение/отказ → възстановена наличност и прихванати писма (`docs/staging-acceptance.md`).
- [x] Staging: адрес в Пловдив, клиентски профил/история/права, проверена demo товарителница чрез reconciliation, проследяване и симулирана доставена/върната поръчка с COD отчет.
- [x] Staging: директно приемане на отговора за нова demo товарителница след поправката на parser-а (една заявка, успешно проследяване).
- [ ] Cutover план: кратко спиране на legacy записите и финален delta import.
- [ ] Rollback план, който запазва поръчките, приети след превключването.
- [ ] Release PR `dev` → `main`, deployment и production smoke проверка.

Техническа сверка с конкретни доказателства и оставащи задачи: [technical audit](docs/technical-audit.md).
SSR prefetch/hydration не се счита за изпълнен само заради продуктовия loader.
Unit/integration покритие не се представя като Playwright покритие.

## 7. Задължителна Playwright workflow матрица

- [x] Гост: каталог → филтри → продукт → вариант → количка → COD checkout → потвърждение.
- [x] Персонализация: размер/цветове → цена → количка → order item snapshot.
- [x] Профил: регистрация → потвърждение → вход → поръчка → история → изход.
- [x] Възстановяване на парола и отнемане на активни сесии — `@auth-lifecycle`.
- [x] Отнета сесия блокира checkout review; повторен вход възстановява review — `@checkout-session`.
- [x] Изтичане по време и recovery през UI по време на checkout, със запазване на формата.
- [x] Админ: продукт → снимка → цена/наличност → публичен каталог → архивиране.
- [x] Админ: нова поръчка → потвърждение → изпращане → доставка → COD отчет.
- [x] Отказ/връщане → коректни наличности, статуси и история.
- [x] Невалиден телефон/адрес, липсващи полета и неподдържана зона — `@checkout-validation` и `@checkout-cod`.
- [x] Подправена клиентска цена/количество; сървърът отхвърля или пресмята правилно — `@checkout-validation`.
- [x] Двама клиенти купуват последна бройка; няма overselling.
- [x] Двойно изпращане и retry след загубен response; една поръчка и един комплект известия.
- [x] Refresh/back navigation и прекъсната мрежа; възстановяване без загуба на изборите.
- [x] Промяна на цена, изчерпване или архивиране след добавяне в количката.
- [x] Неоторизиран admin достъп и опит за чужда поръчка през UI и API — `@admin-roles`, `@orders`.
- [x] Superadmin: назначаване/отнемане на admin права → актуален достъп → audit log.
- [x] Admin няма достъп до superadmin функции през UI или директен API; customer няма административен достъп.
- [x] Забрана за самоповишаване и премахване на последния активен superadmin;
      отнетите права прекратяват административния достъп и в активна сесия.
- [x] Смяна на профил/logout изчиства private query caches (unit) и скрива чуждите поръчки (`@orders`).
- [x] Грешка в API/имейл услугата: коректно състояние и контролиран retry.
- [x] Keyboard navigation, focus management и desktop/mobile checkout.

## 8. След първата версия — отделни feature бранчове

- [ ] Разширяване на Еконт интеграцията от P4/P5: автоматична съпоставка на преведени
      наложени платежи, куриерски откази/връщания и оперативни справки.
- [ ] `codex/stripe-payments`: payment provider adapter, signed webhooks,
      idempotency, изтекли сесии, възстановявания и sandbox E2E; COD остава наличен.
- [ ] Купони и комплекти с изцяло сървърни правила и тестове.
- [ ] Любими продукти, ревюта и разширени справки според реалната нужда.

Двуезичната основа е merge-ната в `dev` чрез PR #2. Frontkit основата е реализирана в `codex/storefront-theme`. P1 native auth, P1.5 администрация и P2 каталог са реализирани. P3 конфигуратор и количка и P4 checkout с наложен платеж са реализирани. P4.5 Frontkit UI, toast известия и data grids са реализирани. P5 обработка на поръчки и клиентска история са реализирани. Следва P6.

P0 локална проверка: 65 unit tests; 100% statements/branches/functions/lines;
интеграционен тест с PostgreSQL; 16 Playwright проверки в desktop/mobile Chromium,
Firefox и WebKit. Тази матрица покрива текущия каталог, не бъдещите checkout функции.

P0.5 i18n локална проверка: 78 unit tests, 100% statements/branches/functions/lines,
PostgreSQL integration и 28 Playwright проверки; Frontkit е избран.
Frontkit проверка: 78 unit tests, четирите coverage метрики 100%, build и PostgreSQL integration;
36 Playwright проверки, визуален desktop/mobile преглед с реалния локален каталог.

Native auth проверка: `pnpm verify:full` — 113 unit tests, 100% за четирите coverage метрики,
PostgreSQL integration и 44 Playwright проверки през реални PostgreSQL и Mailpit.
Административният UI и търговските модели/операции остават в следващите етапи.

Техническото довършване и проверките са описани в [technical completion](docs/technical-completion.md). SSR и нормализираните търговски таблици остават отделни задачи.

## 9. Приемателни забележки от 30 ноември 2026 г.

- [x] Всички забележки по checkout, поръчки, администрация и мобилен UI в един
      бранч `codex/storefront-feedback`. Обхват и проверки: [feedback](docs/storefront-feedback.md).

## 10. Публичен предварителен преглед

- [x] BG/EN страница „В процес на изграждане“ без reviewer промпт; вход само
      за двата разрешени съществуващи профила, без промяна на роли.
- [x] API, магазин, снимки и тестова поща изискват актуална разрешена сесия;
      изход/изтичане затваря достъпа. Възстановяване през прихванатата поща.
- [x] Unit покритие 100% и 16 нови Playwright сценария в четирите браузърни
      проекта; desktop/mobile визуална проверка. [Конфигурация и rollback](docs/preview-access.md).

## 11. Служебна поща на собствения домейн

- [x] `hello@goodlittlethings.cc` → Gmail на собственика чрез Cloudflare Email Routing;
      Resend домейнът и DNS записите за изпращане са потвърдени.
- [x] Общ Resend HTTPS транспорт за профили/пароли и поръчки; BG/EN съдържание,
      reply-to, ограничен timeout, безопасни грешки и стабилни idempotency ключове.
      Unit тестове с mock provider, 100% покритие; локалните тестове остават в Mailpit.
- [x] Отделен sending-only ключ за домейна; временният setup ключ е отнет.
- [x] Потвърдена от собственика доставка на писмо за възстановяване на парола
      до Gmail след активиране в Railway.
      [Конфигурация, ограничения и rollback](docs/domain-email.md).

# Railway и Cloudflare

Избрани от собственика за P6. Създаден е Magic Bands
проект в Railway с работеща отделна staging среда. Собственикът активира R2; създаден е частен bucket
`magic-bands-staging-media` (Standard, Eastern Europe).
Не променяме останалите проекти и домейни в тези акаунти.

Разрешен е текущият workspace с целеви бюджет $10 месечно, без гарантиран таван. От 2 декември 2026 г. staging използва `https://goodlittlethings.cc`;
временният Railway адрес остава за инфраструктурния мониторинг. Cloudflare предоставя `workers.dev`
за Workers; това изисква отделен Worker/proxy, а не само DNS запис към Railway.
Подготвен е по-пряк вариант: Railway адрес и Next.js proxy за API под същия origin.
Браузърът използва `/api`, включително за снимки и административни заявки.
Next.js препраща към фиксиран `API_INTERNAL_URL`; sitemap използва същия вътрешен
origin директно. Клиентът не избира upstream адреса. Не се преписва Origin:
NestJS продължава да отхвърля промени от чужд или липсващ origin.

## Услуги

| Услуга             | Конфигурация                  | Предназначение                    |
| ------------------ | ----------------------------- | --------------------------------- |
| Railway web        | `infra/railway-services.json` | Next.js Node server               |
| Railway API        | `infra/railway-services.json` | NestJS Node server                |
| Railway PostgreSQL | Отделна база за средата       | Приложни данни                    |
| Cloudflare R2      | Частен bucket за средата      | Продуктови изображения през API   |
| Cloudflare DNS     | `goodlittlethings.cc`         | Магазин и API под един общ домейн |

И двете Node услуги използват корена на monorepo. Настройките от
`infra/railway-services.json` са приложени към услугите чрез Railway API.
Файлът е проверим опис на настройки, не автоматично четен deployment manifest.
Новите услуги вече не приемат legacy Config as Code; не задаваме config file path. Не се задава root directory `apps/*`,
защото build-ът използва workspace зависимости. Staging следва `dev`;
production се включва след release приемането. `main` остава непроменен.

API може да слуша на `BIND_HOST=::` (IPv6/dual-stack) и Railway `PORT`. Локалната стойност остава
`127.0.0.1`. `/health/live` проверява процеса, `/health/ready` изпълнява `SELECT 1`;
при недостъпна база връща 503 без connection string. Това не проверява имейли,
R2 или Еконт и не заменя smoke теста. Миграциите се изпълняват като pre-deploy
команда, никога като seed/reset. Преди schema промени се изисква backup/restore план.

## Настройки без секрети в Git

- API: `DATABASE_URL`, `BIND_HOST`, `PORT`, `WEB_ORIGIN`, `APP_ENV`.
- Web: `NEXT_PUBLIC_API_URL=/api` (това е и default), `API_INTERNAL_URL` при build
  и изпълнение, `SITE_URL` за публичния web адрес; `PORT` при изпълнение.
  `API_INTERNAL_URL` е HTTP(S) origin без path/query/credentials, например
  вътрешния Railway адрес и порт на API. При промяна се прави нов web build;
  Turbo включва стойността в build cache key. `WEB_ORIGIN` на API съвпада с
  публичния web адрес, не с вътрешния upstream адрес.
- R2: `MEDIA_ENDPOINT`, `MEDIA_BUCKET`, `MEDIA_ACCESS_KEY`, `MEDIA_SECRET_KEY`,
  `MEDIA_REGION=auto`. Bucket се създава предварително; credentials се ограничават
  до необходимия bucket. Не се включва публичен достъп до bucket.
- Имейли: Resend HTTPS API със sending-only ключ за goodlittlethings.cc;
  [конфигурация и rollback](domain-email.md). SMTP остава поддържан за други
  среди; автоматичните тестове използват локален Mailpit.
- Еконт: виж `docs/econt.md`; live credentials се задават само в съответната среда.

## Нерешени условия преди deployment

- Проверка на Railway плана и ограничаване на разходите в одобрения бюджет.
  Railway hard limit е за целия workspace, включително другите проекти;
  не задаваме общ лимит $10 без разрешение, защото може да ги спре.
  SMTP изисква Railway Pro или по-висок;
  на Hobby е необходима допълнителна имплементация на имейл доставчик през HTTPS.
- Инжектиране на подготвените R2 credentials в бъдещата Railway API услуга.
  Публичен staging API още няма; ежедневният локален API остава на local S3.
- HTTPS smoke проверка на временния web адрес: вход, secure cookie, logout,
  reset links и image upload. API трябва да е достъпно по частната Railway мрежа.
- Rate limiting засега използва socket IP. Зад Next.js това е общ лимит за
  proxy-то; не се доверяваме на произволни `X-Forwarded-For` стойности.
  Преди публично приемане трябва да изберем и тестваме trusted ingress схема
  за индивидуални лимити, без възможност за заобикаляне през директен API достъп.
- Настройка на защитената staging среда с `APP_ENV=staging` и `ECONT_MODE=demo`.
  HTTPS, Secure cookies и частното S3 хранилище са задължителни както в production.
  Live Еконт е забранен в staging; `APP_ENV=test` не се използва за deployment.
- Отделен production bucket и финално копиране при release. Staging копието е
  проверено, но това не е production cutover.
- Backup, проверен restore и пълно staging приемане преди production cutover.

Старият Cloudflare Workers build е свързан с друг Cloudflare акаунт, недостъпен
с проверения вход. Не е променен или премахнат; причина за провала не е потвърдена
чрез build log.

## Проверено staging копие — 30 ноември 2026

Копирани са всички 5 изображения от локалната `ProductMedia` таблица:
123 344 байта, със същите `<id>.webp` object keys и `image/webp` content type.
Всички обекти са изтеглени обратно през удостоверения Cloudflare dashboard;
размерите и SHA-256 съвпадат с локалния API export. Проверимият manifest е
[`r2-staging-manifest.json`](r2-staging-manifest.json).

Публичният достъп е Disabled. Няма променени PostgreSQL записи, credentials
или локална media конфигурация. Оригиналите и локалният export са запазени.
При прекъснат следващ трансфер първо се сравнява manifest-ът и съществуващите
обекти; различно съдържание под същия key не се презаписва без проверка.

## R2 достъп и проверка на API — 30 ноември 2026

С изрично потвърждение е създаден account token `magic-bands-staging-api`:
Object Read & Write само за `magic-bands-staging-media`, валиден до
**30 декември 2026 г.** Не дава административни права за buckets.
S3 credentials са запазени локално извън repository в
`~/.local/share/magic-bands/secrets/r2-staging.env`, с права `0600`.
Стойностите не са в Git, чат или logs. Преди изтичане трябва да се подменят
в staging secret store и да се повтори проверката; не се приема автоматично подновяване.

Шаблонът без секрети е `infra/r2-staging.env.example`. При deployment се задават
неговите `MEDIA_*` настройки в API услугата, а не в web услугата или `NEXT_PUBLIC_*`.
Bucket остава частен; публичният достъп до изображенията е през NestJS `/media/:id`.

Проверено с действителните credentials:

- Production-конфигурираният `S3MediaStore` прочете 5/5 изображения със съвпадащи SHA-256.
- Временен обект под `_verification/` беше записан, прочетен и изтрит успешно;
  списъкът с оригиналните обекти остана непроменен.
- Временен NestJS `MediaModule` на loopback адрес използва реалната локална PostgreSQL
  база и R2. Всичките 5 HTTP отговора бяха `200 image/webp` със същите SHA-256;
  несъществуващ media ID върна `404`. Сървърът беше спрян след проверката.

Това проверява връзката на API компонента с R2, но не е публичен Railway deployment.
Не са изпращани имейли, създавани поръчки или променяни продуктови/потребителски записи.

## Защитен staging достъп

Web услугата използва `APP_ENV=staging`, `STAGING_USERNAME` и произволна
`STAGING_PASSWORD` от поне 24 символа в secret store. Липсваща/къса парола
оставя достъпа затворен. Паролата за staging е отделна от потребителските профили
на магазина. Basic auth защитава страниците, `/api` и файловете; разрешените
заявки не препращат Basic credentials към API. Отговорите са `no-store` и
`noindex, nofollow`. Това е само за staging и не включва нов вход в production.

Изключение са само `GET`/`HEAD /health/live`: минимален web liveness endpoint
без приложни данни, използван от Railway health check. Други методи и API health
адресите остават зад staging паролата. API услугата трябва да има само частна
Railway мрежа; липсата на публичен API домейн се проверява при deployment.

`pnpm e2e:staging` проверява отказан достъп и достъп с тестова парола през реалния
Next.js proxy в четирите браузърни проекта. Тестовите credentials са фикстури и
никога не се използват при deployment. Проверката е включена в `pnpm e2e` и CI.

Текущият Railway workspace е проверен като **Hobby**. Собственикът одобри текущия
workspace с целеви бюджет $10 без гарантиран таван и защитена тестова поща.
Общият лимит на останалите проекти не е променен. Първоначалният staging използваше
`MAIL_MODE=capture`, който допуска само `smtp://mailpit.railway.internal:1025` и само `APP_ENV=staging`.
Mailpit няма SMTP relay/forwarding или публичен домейн; web proxy `/test-mail/`
е зад staging достъпа (native сесия в accounts режим). `TEST_MAIL_ORIGIN` и
`APP_ENV` участват в web build cache key.
Коренът `/test-mail` се proxy-ва изрично към upstream `/test-mail/`, за да няма
цикъл между Next.js canonical redirect и Mailpit webroot redirect. Staging E2E
прави отделен web build и проверява двата URL варианта, UI, assets и API срещу
локален Mailpit с `MP_WEBROOT=test-mail` на порт 8026, включително защитата им.
Писмата са временни: до 100 писма, максимум 24 часа, без persistent volume.
След настройката на собствения домейн е избран Resend HTTPS API; Mailpit остава
за тестове и rollback. Виж [актуалната пощенска конфигурация](domain-email.md).

## Официални справки

- [Railway monorepo](https://docs.railway.com/deployments/monorepo)
- [Railway config as code](https://docs.railway.com/config-as-code/reference)
- [Railway outbound networking и SMTP](https://docs.railway.com/networking/outbound-networking)
- [Railway cost control](https://docs.railway.com/pricing/cost-control)
- [Cloudflare workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
- [R2 S3 API](https://developers.cloudflare.com/r2/api/s3/api/)

## Работещ Railway staging — 30 ноември 2026

Адрес: https://web-staging-7f27df2a.up.railway.app . Проект `Magic Bands`, среда
`staging`; web, API, PostgreSQL 17 и Mailpit са стартирани. Само web има публичен
домейн. API, базата и Mailpit използват частната мрежа. Няма production deployment.

Достъпът е в локалния файл `~/.local/share/magic-bands/secrets/railway-staging.json`
с права `0600`, извън Git: `STAGING_USERNAME`/`STAGING_PASSWORD` за външната защита,
`ADMIN_EMAIL`/`ADMIN_PASSWORD` за отделния native superadmin профил. Паролите са
различни. Профилът е потвърден през прихванато писмо и повишен с `auth:bootstrap`.
Защитената тестова поща е на `/test-mail/`; не изпраща писма навън.

Каталогът е копиран транзакционно само в празната staging база, със запазени IDs:
38 продукта (37 legacy и 1 локален непубликуван), 4 активни, 38 варианта,
76 превода и 5 media записа. Потребители и поръчки не са мигрирани.
Проверени през публичния HTTPS адрес: отказ 401 без staging credentials,
health 204, API readiness 200, регистрация и потвърждение през Mailpit,
superadmin вход/изход, Secure/HttpOnly session cookie, admin overview,
страниците admin/checkout и всичките 5 R2 изображения със съвпадащ SHA-256.
Това е smoke проверка; цялостното staging приемане на покупка/обработка остава отворено.

Локално: 270 unit теста с 100% по четирите coverage метрики, 7 integration
сценария и 104 Playwright проверки. Web clean build изисква `pnpm db:generate`
преди Turbo, понеже type-check обхваща тестови зависимости към API моделите.
Успешният Railway build потвърждава тази стъпка в чиста среда.

Услугите са качени с Railway CLI от `codex/railway-staging`; няма автоматичен
GitHub deployment. `infra/railway-services.json` записва приложените настройки.
RAM/CPU лимитите ограничават ресурсите, но не са месечен разходен таван.
Общият workspace лимит е непроменен; $10 е цел, която трябва да се наблюдава.
R2 ключът трябва да се подмени преди 30 декември 2026 г.

Архивиране, проверен restore и мониторинг: [Operations](operations.md).

След успешен Basic Auth вход staging издава подписана HttpOnly, SameSite=Strict
сесия за 8 часа (Secure при HTTPS), отделна от потребителския вход в магазина.
Това запазва достъпа при загубен браузърен Basic Auth кеш или shop API 401.
Cookie-то не се препраща към API/Mailpit, не се подновява при всяка заявка и
смяна на staging username/password обезсилва старите сесии.

## Собствен домейн — 2 декември 2026

Собственикът закупи `goodlittlethings.cc` в Cloudflare Registrar. Домейнът сочи
към съществуващата Railway **staging** web услуга, порт 3100. Това не е production
release: reviewer защитата, `noindex`, demo Еконт и прихванатата поща са запазени.

- Cloudflare DNS: CNAME `@` → `vwkitp7j.up.railway.app`, DNS only, TTL Auto.
  Cloudflare flatten-ва CNAME на коренния домейн; HTTPS се обслужва от Railway.
- TXT `_railway-verify` съдържа потвърждението, издадено от Railway за този домейн.
- Railway потвърди ownership, propagated DNS и валиден TLS сертификат.
- Web `SITE_URL` и API `WEB_ORIGIN` са `https://goodlittlethings.cc`.
  Двете услуги са redeploy-нати; API proxy остава same-origin `/api`.
- `www` не е конфигуриран. Каноничният адрес е без `www`.
- Старият Railway адрес остава за съществуващия health монитор. За вход и действия
  използвайте новия домейн: Origin guard разрешава записи само от него.
  Cookie сесиите са host-only, затова първото посещение изисква нов reviewer/shop вход.
- API, PostgreSQL, Mailpit и R2 остават частни. Няма нова платена услуга.

Проверено през новия HTTPS адрес: 401 без reviewer достъп, начална страница и
canonical към новия домейн, каталог, account/checkout, API readiness и тестова поща;
успешен native admin login, Secure/HttpOnly cookie, profile и logout. Чужд Origin
е отхвърлен с 403. Reviewer сесията остава валидна след shop logout и shop 401.
HTTP пренасочва с 301 към HTTPS. Няма създадени поръчки или изпратени реални писма.

Rollback: възстановяване на `SITE_URL` и `WEB_ORIGIN` към
`https://web-staging-7f27df2a.up.railway.app` и redeploy на web/API. Няма промяна на
данните или database schema; домейнът може да остане регистриран и при rollback.
Преди production cutover следва отделна настройка на реални имейли/Еконт и
мониторинг на собствения домейн; текущият cron продължава да проверява Railway URL.

## Публична страница преди отваряне

Новият account preview режим заменя reviewer промпта с публична BG/EN страница
и вход само за разрешени съществуващи профили. Конфигурация, deployment ред,
ограничения и rollback: [Preview access](preview-access.md).
Описаният по-горе Basic режим остава наличен за rollback.

## Служебна поща

За real mail на Railway Hobby е добавен Resend HTTPS транспорт. SMTP/Mailpit
остава за изолирани тестове и rollback. [Настройка и ограничения](domain-email.md).

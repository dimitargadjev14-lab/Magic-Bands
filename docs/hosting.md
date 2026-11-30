# Railway и Cloudflare

Избрани от собственика за P6. Подготовката е локална; няма създаден Magic Bands
проект в Railway. Собственикът активира R2; създаден е частен bucket
`magic-bands-staging-media` (Standard, Eastern Europe).
Не променяме останалите проекти и домейни в тези акаунти.

Разрешен бюджет за новите Railway услуги: до $10 месечно. Домейн още няма;
първият staging ще използва временен адрес. Cloudflare предоставя `workers.dev`
за Workers; това изисква отделен Worker/proxy, а не само DNS запис към Railway.
Подготвен е по-пряк вариант: Railway адрес и Next.js proxy за API под същия origin.
Браузърът използва `/api`, включително за снимки и административни заявки.
Next.js препраща към фиксиран `API_INTERNAL_URL`; sitemap използва същия вътрешен
origin директно. Клиентът не избира upstream адреса. Не се преписва Origin:
NestJS продължава да отхвърля промени от чужд или липсващ origin.

## Услуги

| Услуга             | Конфигурация             | Предназначение                    |
| ------------------ | ------------------------ | --------------------------------- |
| Railway web        | `infra/railway-web.json` | Next.js Node server               |
| Railway API        | `infra/railway-api.json` | NestJS Node server                |
| Railway PostgreSQL | Отделна база за средата  | Приложни данни                    |
| Cloudflare R2      | Частен bucket за средата | Продуктови изображения през API   |
| Cloudflare DNS     | Предстои избор на домейн | Магазин и API под един общ домейн |

И двете Node услуги използват корена на monorepo. За всяка услуга се избира
съответният config file path в Railway. Не се задава root directory `apps/*`,
защото build-ът използва workspace зависимости. Staging следва `dev`;
production се включва след release приемането. `main` остава непроменен.

API слуша на `BIND_HOST=0.0.0.0` и Railway `PORT`. Локалната стойност остава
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
- Имейли: текущата имплементация изисква `SMTP_URL` с `smtps://` и `MAIL_FROM`
  в production. Доставчикът и потвърденият изпращащ домейн още не са избрани.
- Еконт: виж `docs/econt.md`; live credentials се задават само в съответната среда.

## Нерешени условия преди deployment

- Проверка на Railway плана и ограничаване на разходите в одобрения бюджет.
  Railway hard limit е за целия workspace, включително другите проекти;
  не задаваме общ лимит $10 без разрешение, защото може да ги спре.
  SMTP изисква Railway Pro или по-висок;
  на Hobby е необходима допълнителна имплементация на имейл доставчик през HTTPS.
- Ограничени R2 credentials само за `magic-bands-staging-media` и настройка
  на staging API. Ключове още не са създадени; локалният API остава на local S3.
- HTTPS smoke проверка на временния web адрес: вход, secure cookie, logout,
  reset links и image upload. API трябва да е достъпно по частната Railway мрежа.
- Rate limiting засега използва socket IP. Зад Next.js това е общ лимит за
  proxy-то; не се доверяваме на произволни `X-Forwarded-For` стойности.
  Преди публично приемане трябва да изберем и тестваме trusted ingress схема
  за индивидуални лимити, без възможност за заобикаляне през директен API достъп.
- Staging трябва да запази HTTPS и сигурните cookies, като допуска изрично demo
  Еконт. Текущият `APP_ENV=production` изисква live Еконт; не заобикаляме това
  с `APP_ENV=test` на публична среда.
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

## Официални справки

- [Railway monorepo](https://docs.railway.com/deployments/monorepo)
- [Railway config as code](https://docs.railway.com/config-as-code/reference)
- [Railway outbound networking и SMTP](https://docs.railway.com/networking/outbound-networking)
- [Railway cost control](https://docs.railway.com/pricing/cost-control)
- [Cloudflare workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
- [R2 S3 API](https://developers.cloudflare.com/r2/api/s3/api/)

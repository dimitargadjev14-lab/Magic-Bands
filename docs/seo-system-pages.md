# SEO и системни страници

Публични страници: начална и публикувани продукти. Съществуващият динамичен
`sitemap.xml` използва публичния каталог; черновите не се добавят от admin API.
`SITE_URL` определя абсолютните URL-и. Production deployment трябва да зададе
реалния HTTPS домейн и `APP_ENV=production`.

- Canonical `/` е само на началната страница. Продуктите имат собствен canonical.
- Account (включително поръчки), admin, cart и checkout имат `noindex, nofollow`
  и не наследяват canonical към началната страница.
- `robots.txt` забранява crawling извън production. В production посочва sitemap
  и изключва API и личните/оперативните маршрути. Това не замества авторизацията.
- Root metadata също задава noindex извън production. Staging допълнително остава
  защитен с парола и `X-Robots-Tag` от proxy; няма промяна на достъпа.
- BG/EN остават на един URL. Сървърните metadata следват locale cookie; не се
  обявяват фиктивни `/bg`/`/en` alternates. Индексирането и на двата езика не е
  гарантирано при този избран модел.
- Open Graph включва име/описание, а при продукт — URL и реалните снимки.
  Съществуващият JSON-LD използва реални цени/наличности и escaping за `<`.
- Общата 404 страница има BG/EN текст и връщане към магазина. Продуктовата 404
  остава специфична за липсващ/непубликуван продукт.
- Route error boundary има преведен retry и връщане към магазина, без raw error
  или stack trace. Global error boundary работи без root providers и показва
  двата езика едновременно, защото самият езиков provider може да е повреден.
  Retry възстановява boundary; не повтаря автоматично checkout mutation.

Проверки: unit тестове за двата езика, retry, provider-independent fallback,
robots средите, private layouts и metadata; Playwright `@seo` за реални HTTP
robots/sitemap, canonical/noindex, 404 статус и връщане към магазина.
Съществуващите сценарии проверяват продуктови metadata и отказан API/възстановяване.
Няма публичен test-only маршрут за умишлено сриване на приложението.

Остава: реален production домейн, проверка на публичния sitemap и crawler достъп
след cutover, Core Web Vitals, реални устройства и screen reader.

Документация на Next.js:

- https://nextjs.org/docs/app/api-reference/file-conventions/error
- https://nextjs.org/docs/app/api-reference/file-conventions/not-found
- https://nextjs.org/docs/app/api-reference/functions/generate-metadata

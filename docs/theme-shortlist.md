# Безплатна тема — първоначално сравнение

Проверено на 2026-11-29. Това е избор на UI основа; NestJS, PostgreSQL,
Zustand, TanStack Query и i18next остават архитектурата на Magic Bands.
Потребителят избра Frontkit / Ember след локален преглед на 2026-11-29.
Визуалната основа е интегрирана и проверена с keyboard/mobile сценарии.
Обхватът и лицензите са описани в [Frontkit integration](frontkit-integration.md). Административният панел се изгражда от нас
с роли `admin` и `superadmin`; платените Frontkit екрани не са част от избрания starter.

| Вариант                                                                   | Безплатен обхват                                                                                   | Адаптация към проекта                                                                                                                                                                        |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Frontkit / Ember](https://thefrontkit.com/free-nextjs-ecommerce-starter) | Начална страница, каталог, продукт, търсене, количка. Next.js 16 / React 19 / Tailwind 4 / shadcn. | Предварителна техническа препоръка: независим от backend, с дизайн токени. Checkout, профил и admin НЕ са включени; ще ги изградим сами по roadmap-а.                                        |
| [DemoShop Nuvi](https://github.com/sajanv88/nextjs-ecommerce-shop-demo)   | Начална страница, колекции, продукт, търсене, количка, информационни страници. Next.js 16 / nuvui. | Авторът описва ivory/serif/editorial стил, подходящ като посока за гривни. Нужен е допълнителен UI слой nuvui; starter-ът изисква Node 24+, а проектът е Node 22. Не копираме целия runtime. |

## Източници и преглед

- Frontkit: [код](https://github.com/thefrontkit/nextjs-ecommerce-starter),
  [MIT лиценз](https://github.com/thefrontkit/nextjs-ecommerce-starter/blob/main/LICENSE),
  [страница със screenshot и сравнение free/paid](https://thefrontkit.com/free-nextjs-ecommerce-starter).
  Свързаното [live demo](https://ecommerce-kit-code.vercel.app) е на платения kit:
  checkout/account/admin екраните му не са част от безплатния код.
- Nuvi: [live demo](https://nextjs-ecommerce-shop-demo.vercel.app/),
  [MIT лиценз](https://github.com/sajanv88/nextjs-ecommerce-shop-demo/blob/main/LICENSE),
  [описание и изисквания](https://github.com/sajanv88/nextjs-ecommerce-shop-demo#readme).

И двата проверени LICENSE файла разрешават употреба, промяна и продажба при
запазване на copyright и license notice. При интеграция фиксираме конкретен commit
и добавяме лицензите за реално използвания код. Лицензът на кода не замества
проверката на снимки, икони и шрифтове. Използваме собствени продуктови снимки.
Не са изпълнявани независими performance/accessibility измервания на тези теми.

## План за интеграция на избрания Frontkit

1. Бранч `codex/storefront-theme` от актуален `dev`.
2. Проверка на избрания commit, dependencies и asset лицензи.
3. Извличане на цветове, типография, spacing и малки shared UI компоненти.
4. Header/footer, BG/EN switcher, каталог и продуктови карти върху настоящите facade hooks.
5. Запазване на store/query архитектурата; премахване на demo data и upsell връзки.
6. BG/EN, keyboard/mobile и loading/error/empty проверки, 100% unit coverage и Playwright.
7. Останалите екрани се изграждат по P1–P6, включително собствен checkout с наложен платеж.

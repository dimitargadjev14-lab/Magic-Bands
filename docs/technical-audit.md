# Техническа сверка — 2026-11-30

Това е историческата сверка преди техническото довършване. Последващите промени
и ограничения са описани в [technical completion](technical-completion.md).

Обхват: `dev` след PR #21, roadmap, архитектурни проверки, schema, auth/checkout/
order workflows и тестова инфраструктура. Това не е production приемане, penetration
test или проверка на реални телефони. Няма промени в `main`, legacy HTML, Firebase
или Railway. Тестовете използват само локалната `magic_bands_test` и Mailpit.

## Поправени пропуски в проверките

- `scripts/quality/dependency-cycles.ts` изгражда граф на локалните TypeScript
  зависимости: относителни imports, `@/`, workspace `@magic/` packages, barrels,
  re-exports, literal dynamic imports и type imports. `pnpm quality` отхвърля цикли;
  отрицателни fixtures доказват проверката. В текущия граф няма цикли. Външните
  packages и computed dynamic imports не се анализират като локални зависимости.
- `@checkout-session`: реално отнета сесия с останал cookie връща 401 при review;
  повторен вход възстановява възможността за review без промяна на количката.
  Това проверява server rejection/recovery; не твърди, че има отделен UI за повторен
  вход в checkout или че данните във формата преживяват logout/remount.
- `@checkout-validation`: API отхвърля невалидни контакти, празен адрес,
  неподдържано населено място/офис, нулево количество и клиентски цени/total.
  Валидната заявка след тях получава сървърно изчислената сума.
- `@checkout-account` вече проверява и историята/детайла на току-що създадена
  персонализирана поръчка. Mailpit проверката за outbox писмото остава.
- `@orders` проверява 403 за customer към admin detail, 401 след logout и 404 за
  чужда лична поръчка след вход с друг акаунт. UI историята не показва чуждия запис.

## Сверка на общите checkbox-и

| Изискване                           | Реално състояние и доказателство                                                                                                                                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Firebase данни и профили            | Експортът и local/staging customer импортът са готови; `legacy-account-order-migration.md`. Firestore security rules не са одитирани.                                                                                |
| Legacy HTML извън новото приложение | `README.md` обозначава legacy; Next build използва `apps/web/app`, не root HTML. Файлът остава непроменен до release.                                                                                                |
| Locale snapshot                     | `PrismaOrderStore` пази валидирания `CheckoutInput` в `ShopOrder.input`, включително `locale`; `SmtpOrderMailer` използва него.                                                                                      |
| Цени и order snapshots              | Цели центове/EUR в contracts, server quote и `ShopOrder.quote`; reserve проверява отново цените/наличностите в транзакция.                                                                                           |
| UUID / публичен номер               | UUID е уникален ID и текущ видим номер. Отделен удобен публичен номер още няма.                                                                                                                                      |
| Търговски модели                    | Има продукти, варианти, media, роли, поръчки, outbox и audit. Items/reservations са JSON snapshots, inventory е във variant, payment/shipment са полета на order; няма всички отделни таблици от първоначалния план. |
| Guest identity                      | Capability key се пази само като hash в базата. Authenticated purchase се свързва със server session customerId. Няма последващо присвояване на guest поръчка към профил.                                            |
| BG/EN дати                          | Order detail/list и role audit използват locale-aware формат. Остава обща сверка на останалите числови полета и timezone поведение.                                                                                  |
| Изчистване на caches                | `auth.test.tsx` доказва премахване на private queries при login/logout/сменен UID или роля; `@orders` проверява видимите данни при смяна на профил.                                                                  |
| Последен superadmin                 | Реалният PostgreSQL тест `identity.integration.ts` проверява конкурентно понижаване и забрана за последния owner. Това не е Playwright покритие на този конкретен случай.                                            |
| Fixtures                            | Базата е изолирана, но suite използва общи fixtures и някои timestamp/random идентификатори. Не маркираме пълна детерминираност/независимост.                                                                        |

## Оставащи технически задачи, подредени за изпълнение

1. **SSR prefetch/hydration на публичния каталог.** `app/page.tsx` рендерира client
   screen; `useCatalog` зарежда през Query. Product detail има server loader, но това
   не покрива общото изискване за request-scoped QueryClient. При реализацията да има
   tests за изолиран cache, server HTML, без дублирана първа заявка и API failure recovery.
2. **Backend граници и use cases.** Controllers вече викат application и domain е
   без Prisma/Nest. Някои services събират няколко операции (`SessionService`,
   `ManagementService`, `IdentityService`), а cross-module imports използват concrete
   application файлове. Нужни са публични interfaces и целеви refactor с тестове,
   без промяна на транзакциите, locks, idempotency или shipment reconciliation.
3. **Данни и клиентско поведение.** Отделен публичен номер, решение/миграции за
   първоначално планираните нормализирани модели и защитен guest-order claim.
   Не свързваме поръчки само по съвпадение на въведен имейл.
4. **Оставаща E2E матрица.** Един непрекъснат register → verify → buy → history →
   logout сценарий; истинско изтичане по време и recovery през UI; last-superadmin
   browser сценарий; back navigation с непопълнена checkout форма; mail failure/retry.
   Съществуващите unit/integration тестове не заместват тези browser сценарии.
5. **Тестови fixtures.** Детерминирани IDs на scenario/project, cleanup/изолация на
   общите settings/users/catalog и доказана независимост от реда на изпълнение.

## Външни release зависимости

Production домейн/среда, реални имейли и Еконт, търговски текстове, наличностите на
33 чернови, production import/reconciliation, мониторинг/backup alarms, cutover и
rollback остават в P6. Branch protection изисква собственика. Реални телефони и
screen reader остават отложени по решение на потребителя. Старата Firebase поръчка
е изключена от миграцията; запазена е в частния архив и не е нова implementation задача.

## Проверка на тази промяна

- Format, lint, TypeScript, architecture/file-size gates и production build са успешни.
- 313 unit теста в 78 suites; 100% statements/branches/functions/lines, без промяна
  на coverage обхвата или ignore директиви.
- 8 PostgreSQL integration теста; 124 Playwright проверки: 29 във всяка от четирите
  browser конфигурации и 8 staging-access проверки. Няма retries или skipped tests.
- Първият `verify:full` спря в media integration теста при недостъпен локален
  S3 service. След стартирането му integration и цялата E2E матрица минаха;
  `pnpm verify` беше успешно преди това. Local dev сървърът се връща след E2E.

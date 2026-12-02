# Поща на goodlittlethings.cc

`hello@goodlittlethings.cc` е служебният адрес. Cloudflare Email Routing
препраща входящите писма към потвърдения Gmail на собственика. Това е alias,
а не отделна пощенска кутия със собствена парола. Catch-all остава изключен.

Автоматичните писма се изпращат от NestJS през Resend HTTPS API. Railway Hobby
не допуска външен SMTP. И двата вида писма — профил/парола и поръчки — използват
общия транспорт, с BG/EN съдържание и адрес за отговор.

## Настройки само на API услугата

```dotenv
MAIL_MODE=resend
RESEND_API_KEY=REPLACE_WITH_DOMAIN_SCOPED_SENDING_KEY
MAIL_FROM=Good Little Things <hello@goodlittlethings.cc>
MAIL_REPLY_TO=hello@goodlittlethings.cc
MAIL_BRAND=Good Little Things
```

Ключът е секрет в Railway, никога в frontend, Git или logs. Resend трябва да
потвърди домейна преди превключването. Resend SPF/MX за Return-Path се добавят
на `send.goodlittlethings.cc`, а не вместо Cloudflare MX записите на корена.
DKIM използва `resend._domainkey`; DNS-only `rsend` CNAME сочи към
`send.forge.rmta.net`. DMARC е `p=quarantine` с relaxed alignment. Всички
изисквани Resend записи са потвърдени от доставчика.
Open/click tracking не е необходим за служебните писма.

Free планът има лимит 3 000 писма месечно и 100 дневно за целия Resend team;
ако и други проекти ползват същия акаунт, те споделят квотата. Не включваме
платени overages. Неприета заявка или timeout връща безопасна грешка без
provider response, ключ, reset token или лично съдържание в logs.

## Retry и ограничения

HTTP заявките са с 20-секунден timeout и без redirects или автоматични retry
в транспорта. Order outbox запазва съществуващите lease и backoff правила.
Resend получава стабилен `Idempotency-Key`: hash на уникалния order event ID,
а за authentication — hash на цялото съобщение, включително уникалния token.
Променен reset token винаги създава различно писмо.

Resend пази ключовете **24 часа**. Това не е гаранция за exactly-once извън
този срок. Дълго блокирал outbox изисква оперативна проверка преди повторно
изпращане. Глобалната roadmap задача за дедупликация при всякакъв неясен
резултат остава отворена. Успешен API отговор означава приемане от доставчика,
а не доказана доставка до Inbox; статусът се проверява в Resend.

## Активиране и rollback

1. Потвърдете Cloudflare routing и Resend DNS; създайте отделен sending-only
   ключ само за този домейн. Отнемете временния setup ключ след настройката.
2. Преди първото превключване проверете pending outbox. Стари тестови писма
   не трябва да се изпращат към реални адреси при смяната на доставчика.
3. Настройте API variables и публикувайте проверения build. Не променяйте
   `APP_ENV=staging`, preview достъпа или `ECONT_MODE=demo`.
4. Реален потребител може да използва „Забравена парола“ и да потвърди доставката.
   Автоматичните тестове никога не изпращат външни писма: SMTP е локален Mailpit,
   а Resend заявките са mock-нати. Реалното изпращане е забранено при local/test
   `APP_ENV` дори ако погрешно бъде зададен Resend режим.

Rollback: `MAIL_MODE=capture`, `SMTP_URL=smtp://mailpit.railway.internal:1025`,
запазен `MAIL_FROM`, redeploy на API. Входящият служебен адрес остава активен.

Справки: [Resend API](https://resend.com/docs/api-reference/emails/send-email),
[idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys),
[квоти](https://resend.com/pricing),
[Railway SMTP](https://docs.railway.com/networking/outbound-networking).

## Проверено в staging — 2 декември 2026

API е публикуван с Resend; собственикът потвърди получено писмо за
възстановяване на парола в Gmail. Публичният контакт е `hello@goodlittlethings.cc`.
Преди включването нямаше чакащи outbox писма. Setup ключът е отнет, а
приложният ключ е ограничен до изпращане от този домейн.

Проверки: 414 unit tests с 100% за четирите coverage метрики, 9 PostgreSQL
integration tests и 172 Playwright сценария; след deployment — вход/изход,
магазин, администрация, тестова поща и отказан неразрешен достъп.

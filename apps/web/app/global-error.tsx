'use client';
// This boundary must work even when the root layout and its providers fail.
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="bg">
      <body>
        <title>Magic Bands — грешка / error</title>
        <meta name="robots" content="noindex, nofollow" />
        <main>
          <h1>Страницата не може да се зареди</h1>
          <p lang="en">This page could not load.</p>
          <button type="button" onClick={reset}>
            Опитай отново / Try again
          </button>
          <p>
            <a href="/">Към магазина / Back to the store</a>
          </p>
        </main>
      </body>
    </html>
  );
}

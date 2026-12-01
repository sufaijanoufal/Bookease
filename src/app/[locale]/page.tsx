
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("Home");

  return (
    <main className="flex-1 bg-white">

      {/* Hero Section */}
      <section className="bg-blue-50">
        <div className="mx-auto max-w-7xl px-6 py-24 text-center sm:py-32">

          <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
            {t("badge")}
          </span>

          <h1 className="mx-auto mt-8 max-w-4xl text-4xl font-bold tracking-tight text-gray-900 sm:text-6xl">
            {t("heading")}
            <span className="block text-blue-600">
              {t("headingHighlight")}
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-gray-600">
            {t("description")}
          </p>

          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">

            <Link
              href={`/${locale}/book`}
              className="rounded-lg bg-blue-600 px-8 py-3.5 font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              {t("findServices")}
            </Link>

            <Link
              href={`/${locale}/signup`}
              className="rounded-lg border border-gray-300 bg-white px-8 py-3.5 font-semibold text-gray-700 hover:bg-gray-50"
            >
              {t("getStarted")}
            </Link>

          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-6 py-20">

        <div className="text-center">
          <h2 className="text-3xl font-bold text-gray-900">
            {t("sectionTitle")}
          </h2>

          <p className="mt-4 text-gray-600">
            {t("sectionDescription")}
          </p>
        </div>

        <div className="mt-14 grid gap-10 md:grid-cols-3">

          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-600">
              1
            </div>
            <h3 className="mt-5 text-lg font-semibold text-gray-900">
              {t("discover")}
            </h3>
            <p className="mt-2 text-gray-600">
              {t("discoverDescription")}
            </p>
          </div>

          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-600">
              2
            </div>
            <h3 className="mt-5 text-lg font-semibold text-gray-900">
              {t("chooseTime")}
            </h3>
            <p className="mt-2 text-gray-600">
              {t("chooseTimeDescription")}
            </p>
          </div>

          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-600">
              3
            </div>
            <h3 className="mt-5 text-lg font-semibold text-gray-900">
              {t("bookOnline")}
            </h3>
            <p className="mt-2 text-gray-600">
              {t("bookOnlineDescription")}
            </p>
          </div>

        </div>
      </section>

      {/* Business Owner CTA */}
      <section className="bg-gray-900">
        <div className="mx-auto max-w-7xl px-6 py-16 text-center">

          <h2 className="text-3xl font-bold text-white">
            {t("businessTitle")}
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-gray-300">
            {t("businessDescription")}
          </p>

          <Link
            href={`/${locale}/signup`}
            className="mt-8 inline-block rounded-lg bg-white px-8 py-3 font-semibold text-gray-900 hover:bg-gray-100"
          >
            {t("startWithBookEase")}
          </Link>

        </div>
      </section>

    </main>
  );
}

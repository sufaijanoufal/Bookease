
import { useTranslations } from "next-intl";

export default function ServicesPage() {
  const t = useTranslations("ServicesPage");

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <h1 className="text-3xl font-bold">
        {t("title")}
      </h1>

      <p className="mt-3 text-gray-600">
        {t("description")}
      </p>
    </main>
  );
}

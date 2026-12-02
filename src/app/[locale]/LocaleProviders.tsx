import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import PublicHeader from "@/components/PublicHeader";

export default async function LocaleProviders({
    children,
}: {
    children: React.ReactNode;
}) {
    const messages = await getMessages();

    return (
        <NextIntlClientProvider messages={messages}>
            <PublicHeader />
            {children}
        </NextIntlClientProvider>
    );
}
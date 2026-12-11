import { getTranslations } from "next-intl/server";
import { Link } from "@/src/i18n/routing";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export default async function ForgotPasswordPage() {
  const t = await getTranslations("Auth");

  return (
    <main className="flex justify-center px-4 py-6 sm:min-h-[70vh] sm:items-center sm:py-16">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="text-center">
          <Link
            href="/"
            className="text-2xl font-bold tracking-tight text-gray-950"
          >
            Nunvio
          </Link>
          <h1 className="mt-6 text-xl font-semibold text-gray-900">
            {t("forgotTitle")}
          </h1>
          <p className="mt-2 text-sm text-gray-500">{t("forgotSubtitle")}</p>
        </div>

        <div className="mt-8">
          <ForgotPasswordForm />
        </div>
      </div>
    </main>
  );
}

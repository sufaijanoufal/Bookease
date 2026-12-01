
"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createBusinessSchema,
  type BusinessFormData,
} from "@/lib/validations/business";

export default function NewBusinessPage() {
  const router = useRouter();
  const t = useTranslations("BusinessSetup");
  const businessSchema = createBusinessSchema({
  nameMin: t("nameMin"),
  slugMin: t("slugMin"),
  slugFormat: t("slugFormat"),
});
  const [message, setMessage] = useState("");

  const {
  register,
  handleSubmit,
  formState: { errors, isSubmitting },
} = useForm<BusinessFormData>({
  resolver: zodResolver(businessSchema),
  defaultValues: {
    name: "",
    slug: "",
    description: "",
    phone: "",
  },
});

  async function onSubmit(formData: BusinessFormData) {
    setMessage("");

    const supabase = createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      router.push("/login");
      return;
    }

    const { data: existingBusiness, error: checkError } =
      await supabase
        .from("businesses")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle();

    if (checkError) {
      setMessage(t("checkError"));
      return;
    }

    if (existingBusiness) {
      setMessage(t("alreadyExists"));
      return;
    }

    const { error } = await supabase.rpc("create_business", {
      p_name: formData.name,
      p_slug: formData.slug,
      p_description: formData.description || null,
      p_phone: formData.phone || null,
    });

    if (error) {
      if (error.code === "23505") {
        setMessage(t("alreadyExists"));
        return;
      }

      console.error("Business creation error:", error);
      setMessage(t("createError"));
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto mt-12 max-w-lg p-6">
      <h1 className="mb-6 text-2xl font-bold">
        {t("title")}
      </h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <input
            type="text"
            {...register("name")}
            placeholder={t("name")}
            required
            className="w-full rounded border p-3"
          />
          {errors.name && (
            <p className="mt-1 text-sm text-red-600">
              {errors.name.message}
            </p>
          )}
        </div>

        <div>
          <input
            type="text"
            {...register("slug")}
            placeholder={t("slug")}
            required
            className="w-full rounded border p-3"
          />
          {errors.slug && (
            <p className="mt-1 text-sm text-red-600">
              {errors.slug.message}
            </p>
          )}
        </div>

        <div>
          <textarea
            placeholder={t("description")}
            {...register("description")}
            className="w-full rounded border p-3"
          />
          {errors.description && (
            <p className="mt-1 text-sm text-red-600">
              {errors.description.message}
            </p>
          )}
        </div>

        <div>
          <input
            type="tel"
            placeholder={t("phone")}
            {...register("phone")}
            className="w-full rounded border p-3"
          />
          {errors.phone && (
            <p className="mt-1 text-sm text-red-600">
              {errors.phone.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded bg-black p-3 text-white"
        >
          {isSubmitting ? t("creating") : t("create")}
        </button>
      </form>

      {message && (
        <p className="mt-4 text-sm text-red-600">
          {message}
        </p>
      )}
    </div>
  );
}

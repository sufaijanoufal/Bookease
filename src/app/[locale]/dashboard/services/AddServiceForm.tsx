
"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createServiceSchema } from "@/lib/validations/service";
import { z } from "zod";
import type { ServiceFormData } from "@/lib/validations/service";
import { useTranslations } from "next-intl";

type AddServiceFormProps = {
  businessId: string;
  service?: Service;
  onCancel?: () => void;
  onSuccess?: () => void;
};
type Service = {
  id: string;
    name: string;
    description: string | null;
    duration_minutes: number;
    price: number;
    is_active: boolean;
};
export default function AddServiceForm({ businessId ,service,onCancel,onSuccess}: AddServiceFormProps) {
 const t = useTranslations("AddServiceForm");

const serviceSchema = createServiceSchema({
    nameMin: t("nameMin"),
    durationInteger: t("durationInteger"),
    durationPositive: t("durationPositive"),
    priceMin: t("priceMin"),
});
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
} = useForm<
    z.input<typeof serviceSchema>,
    unknown,
    z.output<typeof serviceSchema>
>({
    resolver: zodResolver(serviceSchema),
   defaultValues: {
    name: service?.name ?? "",
    description: service?.description ?? "",
    duration: service?.duration_minutes ?? 30,
    price: service?.price ?? 0,
},

});
useEffect(() => {
    if (service) {
        reset({
            name: service.name,
            description: service.description ?? "",
            duration: service.duration_minutes,
            price: service.price,
        });
    }
}, [service, reset]);

   async function onSubmit(formData: ServiceFormData)
{
  const supabase = createClient();

  const { error } = service
    ? await supabase
          .from("services")
          .update({
              name: formData.name,
              description: formData.description,
              duration_minutes: formData.duration,
              price: formData.price,
          })
          .eq("id", service.id)
          .eq("business_id", businessId)
    : await supabase
          .from("services")
          .insert({
              business_id: businessId,
              name: formData.name,
              description: formData.description,
              duration_minutes: formData.duration,
              price: formData.price,
          });

    if (error) {
    console.error("Service save error:", error.message);

    setError("root", {
        type: "server",
        message: t("saveError"),
    });

    return;
}
    reset();

if (service) {
    onCancel?.();
} else {
    onSuccess?.();
}
}
    return (
      <div className="mt-8 max-w-lg rounded-lg border p-6">
        <h2 className="text-xl font-semibold mb-5">
   {service ? t("editTitle") : t("addTitle")}
</h2>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <input 
            type="text"
            {...register("name")}
            placeholder={t("namePlaceholder")}
            className="w-full rounded-md border p-3"
          />
          {errors.name && (
    <p className="text-sm text-red-600">{errors.name.message}</p>
)}

          <textarea
            placeholder={t("descriptionPlaceholder")}
            {...register("description")}
            className="w-full rounded-md border p-3"
          />

          <input
            type="number"
            min="0"
    step="0.01"
            placeholder={t("pricePlaceholder")}
            {...register("price")}
            className="w-full rounded-md border p-3"
          />
          {errors.price && (
    <p className="text-sm text-red-600">{errors.price.message}</p>
)}

          <input
            type="number"
            min="1"
    step="1"
            placeholder={t("durationPlaceholder")}
           {...register("duration")}
            className="w-full rounded-md border p-3"
          />
          {errors.duration && (
    <p className="text-sm text-red-600">{errors.duration.message}</p>
)}
{errors.root && (
    <p className="text-sm text-red-600">
        {errors.root.message}
    </p>
)}
          <button 
           type="submit"
           disabled={isSubmitting}
           className="w-full rounded-md bg-black p-3 text-white hover:bg-gray-800 disabled:opacity-50"
           >  {isSubmitting
    ? t("saving")
    : service
        ? t("update")
        : t("add")}
           </button>
           {service && (
  <button
    type="button"
    onClick={onCancel}
    className="w-full rounded-md border p-3 hover:bg-gray-100"
  >
    {t("cancel")}
  </button>
)}
          
        </form>
       
      </div>
    );

}
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import AddServiceForm from "./AddServiceForm";
import { useTranslations } from "next-intl";

type Service = {
  id: string;
  name: string;
  description:string | null;
  duration_minutes: number;
  price: number;
  is_active: boolean;
}

type ServiceListProps = {
    businessId: string;
    editingService: Service | null;
    setEditingService:(service: Service | null) => void;
    refreshKey: number;
};

export default function ServicesList({
   businessId,editingService,setEditingService,refreshKey
}: ServiceListProps) {

     const t = useTranslations("ServicesList");

    const [services,setServices] = useState<Service[]>([]);
    const [loading, setLoading] = useState(true);
    

async function fetchServices() {
    const supabase = createClient();

    setLoading(true);

    const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Error fetching services:", error.message);
    } else {
        setServices(data ?? []);
    }

    setLoading(false);
}

useEffect(() => {
    fetchServices();
}, [businessId,refreshKey]);

    async function deleteService(serviceId:string) {
       const confirmed = window.confirm(
       t("confirmDelete")
       );

       if(!confirmed) return;

       const supabase = createClient();

       const { error } = await supabase 
          .from("services")
          .delete()
          .eq("id",serviceId)
          .eq("business_id",businessId);

        if(error) {
           alert(t("deleteError"));
            return;
        }
        setServices((currentServices) => 
        currentServices.filter(
            (service) => service.id !== serviceId
        )
    );
    }
    if(loading) {
        return <p className="mt-6">{t("loading")}</p>
    }

    return (
        <div className="mt-8">
            <h2 className="text-xl font-semibold mb-4">
                	{t("title")}
            </h2>
            {editingService && (
    <AddServiceForm
        businessId={businessId}
        service={editingService}
       onCancel={() => {
    setEditingService(null);
    fetchServices();
}}
    />
)}
            {services.length === 0 ? (
                <p>{t("empty")}</p>
            ): (
                <div className="space-y-3">
                    {services.map((service) => (
                        <div key={service.id}
                         className="rounded-lg border p-4"
                         >
                        <h3 className="font-semibold">
                            {service.name}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                            {service.description}
                        </p>
                        <p className="mt-2 text-sm">
                            {t("price")}: Rs {service.price}
                        </p>
                        <p className="text-sm">
                          {t("duration")}: {service.duration_minutes} {t("minutes")}
                         </p>
                         <button
    onClick={() => setEditingService(service)}
    className="mt-3 mr-2 rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
>
    {t("edit")}
</button>
                         <button
    onClick={() => deleteService(service.id)}
    className="mt-3 rounded-md bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
>
    {t("delete")}
</button>
                    </div>
                    ))}
                </div>
            )}
        </div>
    );
}
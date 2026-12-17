"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useIsAdmin } from "@/stores/authStore";
import { useMounted } from "@/lib/useMounted";

export default function AdminIndexPage() {
  const router = useRouter();
  const hydrated = useMounted();
  const isAdmin = useIsAdmin();

  useEffect(() => {
    if (!hydrated) return;
    router.replace(isAdmin ? "/admin/orders" : "/admin/login");
  }, [hydrated, isAdmin, router]);

  return null;
}

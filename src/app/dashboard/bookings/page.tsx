"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

export default function BookingsRedirectPage() {
  const router = useRouter();

  React.useEffect(() => {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const orderId = params?.get("order_id");
    const target = orderId
      ? `/dashboard?tab=bookings&order_id=${encodeURIComponent(orderId)}`
      : "/dashboard?tab=bookings";
    router.replace(target);
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="w-8 h-8 border-2 border-[#5145cd] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

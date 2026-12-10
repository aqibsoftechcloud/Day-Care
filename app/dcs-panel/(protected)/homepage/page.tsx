"use client";

import { ShieldOff } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { HomepageManager } from "@/components/admin/homepage/HomepageManager";
import { usePermission } from "@/hooks/usePermission";

export default function HomepageManagementPage() {
  const { canView, canUpdate, has } = usePermission();
  const hasViewAccess = canView("homepage-management");

  if (!hasViewAccess) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card px-6 py-20 text-center shadow-xs">
        <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <ShieldOff className="size-5" aria-hidden="true" />
        </span>
        <p className="text-subtitle text-foreground">Access restricted</p>
        <p className="mt-1 max-w-sm text-body-sm text-muted-foreground">You don&apos;t have permission to view Homepage Management.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Homepage Management"
        description="Edit the homepage's text, links, section order and visibility, the Why Choose Us cards, the header logo text and the homepage SEO. Changes are saved as a draft, previewed, then published."
      />

      <HomepageManager canUpdate={canUpdate("homepage-management")} canPublish={has("homepage-management.publish")} />
    </div>
  );
}

"use client";

import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

export function TombolCobaLagi() {
  return (
    <Button className="gap-2" onClick={() => window.location.assign("/")}>
      <RefreshCw className="size-4" /> Coba lagi
    </Button>
  );
}

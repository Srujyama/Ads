"use client";

/* TEMPORARY — part of the /_smoke harness. Deleted with it. */
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";

export function ToastProbe() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => toast("Run complete", { description: "eval-7f31a9c2 · n 764" })}>
        toast
      </Button>
      <Button
        variant="ghost"
        onClick={() =>
          toast.error("Gate G3 failed", { description: "coverage 0.61 below floor 0.70" })
        }
      >
        toast.error
      </Button>
      <Button
        variant="ghost"
        onClick={() =>
          toast.success("Separable", { description: "ON vs ASICS · Δ 4.1 pts · CI excludes 0" })
        }
      >
        toast.success
      </Button>
    </div>
  );
}

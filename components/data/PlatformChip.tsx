import { PLATFORM_VAR } from "@/lib/format";
import type { PlatformId } from "@/lib/corpus/types";

export function PlatformChip({ id, name, note }: { id: PlatformId; name: string; note?: string }) {
  return (
    <span className="chip" style={{ "--chip-color": PLATFORM_VAR[id] } as React.CSSProperties}>
      {name}
      {note ? ` · ${note}` : ""}
    </span>
  );
}

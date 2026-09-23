import { TableSkeleton } from "@/components/ui/TableSkeleton";

/** `/decisions` is `force-dynamic` and 60 rows wide. Same reason as `/index`. */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-(--container-wide) px-5 pt-10 pb-20">
      <div className="h-14 w-[18ch] rounded-xs bg-graphic opacity-20 motion-safe:animate-(--animate-fill)" />
      <div className="mt-10">
        <TableSkeleton rows={10} cols={6} label="Loading the decision ledger" />
      </div>
    </div>
  );
}

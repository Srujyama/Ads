import { TableSkeleton } from "@/components/ui/TableSkeleton";

/**
 * `/index` is `force-dynamic`: the server renders a different ranking for every query string, so a
 * filter click costs a round trip. Without this the App Router holds the previous page on screen
 * for that whole trip and the click reads as a no-op.
 */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-(--container-wide) px-5 pt-10 pb-20">
      <div className="h-14 w-[22ch] rounded-xs bg-graphic opacity-20 motion-safe:animate-(--animate-fill)" />
      <div className="mt-10">
        <TableSkeleton rows={6} cols={8} label="Loading the index" />
      </div>
    </div>
  );
}

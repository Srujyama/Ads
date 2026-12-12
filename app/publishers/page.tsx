import Publishers from "@/site/pages/Publishers";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "For publishers \u2014 Eyeball",
  "Add your page, prove it is yours, and earn a share each time an agent a person sent gets an offer there. Readers see nothing new.",
);

export default function Page() {
  return <Publishers />;
}

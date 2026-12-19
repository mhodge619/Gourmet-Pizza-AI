import { notFound } from "next/navigation";
import { pilot } from "../../lib/staff/access";

export const dynamic = "force-dynamic";

export default function LocalLayout({ children }: { children: React.ReactNode }) {
  if (pilot()) notFound();
  return children;
}

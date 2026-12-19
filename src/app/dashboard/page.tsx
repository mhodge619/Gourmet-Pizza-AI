import { menu } from "../../lib/menu/load";
import { ticketLabels } from "./labels";
import Dashboard from "./dashboard";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pilot, staffCookie, validSession } from "../../lib/staff/access";

export const metadata = { title: "Employee dashboard | Gourmet Pizza AI" };

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (pilot() && !validSession((await cookies()).get(staffCookie())?.value)) redirect("/staff");
  return <Dashboard labels={ticketLabels(menu)} staff={pilot()} />;
}

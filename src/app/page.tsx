import Link from "next/link";
import { redirect } from "next/navigation";
import { pilot } from "../lib/staff/access";

export const dynamic = "force-dynamic";

const pages = [
  ["/call", "Practice call", "Voice or text"],
  ["/dev/pronunciations", "Pizza pronunciations", "Teach Eric"],
  ["/dashboard", "Employee dashboard", "Review orders"],
  ["/dev/tools", "Tool console", "Try Scenario 1"],
];

export default function Home() {
  if (pilot()) redirect("/dashboard");
  return <>
    <p className="text-xs font-bold uppercase tracking-[.2em] text-[#a4331e]">Phase 1 · Local demo</p>
    <h1 className="my-5 font-serif text-5xl tracking-tight sm:text-7xl">Gourmet Pizza AI</h1>
    <p>Place a demo pickup order with Eric, then review it on the employee dashboard.</p>
    <nav className="mt-12 border-t border-current/25">
      {pages.map(([href, name, stage]) =>
        <Link key={href} href={href} className="flex items-center gap-5 border-b border-current/25 py-6 hover:text-[#a4331e]">
          <span className="grow text-xl font-semibold">{name}</span>
          <span className="text-sm">{stage}</span>
          <span aria-hidden="true">→</span>
        </Link>)}
    </nav>
  </>;
}

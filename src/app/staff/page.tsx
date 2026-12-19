import { notFound } from "next/navigation";
import { hosted, pilot } from "../../lib/staff/access";

export default async function Staff({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { failed } = await searchParams;
  if (!pilot()) notFound();
  return <section className="mx-auto max-w-md rounded-2xl border border-tan bg-paper p-7 shadow-sm">
    <p className="text-xs font-bold uppercase tracking-widest text-brown">Gourmet Pizza · {hosted() ? "Private pilot" : "Local pilot"}</p>
    <h1 className="my-4 font-serif text-3xl font-bold">Staff sign-in</h1>
    <p>{hosted() ? "Use your private pilot access code." : "Copy the private code from the PowerShell window that started this pilot."}</p>
    <form method="post" action="/api/staff" className="mt-6 grid gap-3">
      <label className="font-bold" htmlFor="code">Staff code</label>
      <input className="rounded-lg border border-brown bg-white p-3" required id="code" name="code" type="password" autoComplete="off" maxLength={32} />
      {failed && <p role="alert" className="text-alert-dark">Sign-in failed. Check the code or wait a minute before trying again.</p>}
      <button className="cursor-pointer rounded-lg bg-green p-3 font-bold text-white">Open dashboard</button>
    </form>
  </section>;
}

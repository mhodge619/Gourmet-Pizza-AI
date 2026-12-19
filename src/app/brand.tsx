import Link from "next/link";

// The project's own pizza-slice mark (not the shop's logo, which needs the manager's OK).
export function Mark({ size = 36 }: { size?: number }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" fill="none" stroke="white" strokeWidth="1.6" className="shrink-0">
    <circle cx="16" cy="16" r="16" fill="#a9361d" stroke="none"/>
    <path d="M7 10Q16 3 25 10L16 26Z M8.8 13Q16 7 23.2 13" strokeLinejoin="round"/>
    <circle cx="14" cy="15" r="1"/><circle cx="18" cy="18" r="1"/>
  </svg>;
}

// A small gold scroll, like the flourishes on the shop's green sign. Drawn here, not copied.
function Flourish({ flip = false }: { flip?: boolean }) {
  return <svg viewBox="0 0 24 32" width="15" height="20" aria-hidden="true" fill="none" stroke="#D9C38F" strokeWidth="1.8" strokeLinecap="round"
    className={"hidden shrink-0 sm:block " + (flip ? "-scale-x-100" : "")}>
    <path d="M22 16C14 16 10 9 13 5c2-3 7-1 5 3s-7 1-6-2M22 16C14 16 10 23 13 27c2 3 7 1 5-3s-7-1-6 2M3 16h8"/>
  </svg>;
}

// Name plate styled like the shop's storefront sign: dark green, cream lettering, gold trim.
export function Nameplate() {
  return <Link href="/" className="flex min-h-12 min-w-0 items-center gap-3 rounded-xl">
    <Mark />
    <span className="flex min-w-0 items-center gap-1.5 rounded-[14px] border-2 border-gold bg-green px-2.5 py-1 text-cream shadow-[inset_0_0_0_2px_var(--color-green),inset_0_0_0_3px_rgb(217_195_143/.55)] sm:px-3">
      <Flourish />
      <span className="min-w-0 text-center leading-tight">
        <span className="block font-serif text-base font-bold sm:text-lg">The Gourmet Pizza Shoppe</span>
        <span className="block font-script text-sm text-[#F2E6C9]">Redlands, California</span>
      </span>
      <Flourish flip />
    </span>
  </Link>;
}

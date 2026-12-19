"use client";

import Link from "next/link";
import { Nameplate } from "../brand";
import { Conversation } from "./conversation";

export default function Practice() {
  return <div className="practice">
    <nav aria-label="Site" className="mb-6 flex flex-wrap items-center justify-between gap-3 sm:mb-10">
      <Nameplate />
      <Link href="/dev/pronunciations" target="_blank" rel="noopener" className="ml-auto font-bold text-green underline">Pronunciations</Link>
      <Link href="/dashboard" target="_blank" rel="noopener"
        className="inline-flex min-h-12 items-center rounded-full px-3 font-bold text-green underline decoration-2 underline-offset-4 hover:text-green-dark">
        Staff<span className="sr-only sm:not-sr-only">&nbsp;dashboard</span><span className="sr-only"> (opens in a new tab)</span><span aria-hidden="true">&nbsp;↗</span>
      </Link>
    </nav>
    <Conversation />
  </div>;
}

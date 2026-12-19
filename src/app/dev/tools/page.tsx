import { notFound } from "next/navigation";
import { menu } from "../../../lib/menu/load";
import { pilot } from "../../../lib/staff/access";
import { consoleMenu } from "./catalog";
import Console from "./console";

export default function ConsolePage() {
  if (pilot()) notFound();
  return <Console items={consoleMenu(menu)} />;
}

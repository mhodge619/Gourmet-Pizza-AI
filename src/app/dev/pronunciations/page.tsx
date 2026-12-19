import { notFound } from "next/navigation";
import { pilot } from "../../../lib/staff/access";
import { menu } from "../../../lib/menu/load";
import { pizzaNames } from "../../../lib/menu/pronunciations";
import { pronunciations } from "../../../lib/menu/pronunciation-store";
import Editor from "./editor";

export default function PronunciationPage() {
  if (pilot()) notFound();
  let saved;
  try { saved = pronunciations.read(); }
  catch { return <p role="alert">Could not read data/runtime/pronunciations.json. Check the file before editing.</p>; }
  return <Editor pizzas={pizzaNames(menu)} initial={saved} />;
}

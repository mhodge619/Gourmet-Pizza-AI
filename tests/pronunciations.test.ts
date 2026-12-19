import { afterEach, expect, test, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { menu } from "../src/lib/menu/load";
import { pizzaNames, voiceReply } from "../src/lib/menu/pronunciations";
import { pronunciationStore, spellingList } from "../src/lib/menu/pronunciation-store";
import { addPizza, emptyCart } from "../src/lib/cart/cart";
import { POST } from "../src/app/api/pronunciations/route";

afterEach(()=>vi.unstubAllEnvs());

test("all menu pizzas support phonetic spelling without changing the displayed name",()=>{
  const pizzas = pizzaNames(menu);
  expect(pizzas.length).toBe(menu.items.filter(i=>i.type!=="simple").length);
  const entries = spellingList.parse(Object.fromEntries(pizzas.map(p=>[p.id,"SOUND-it-out"])));
  for (const pizza of pizzas) {
    const reply = {say:pizza.name,description:pizza.name};
    expect(voiceReply(reply,menu,entries)).toEqual({say:"SOUND-it-out",description:pizza.name});
  }
});

test("both halves use spellings in spoken confirmation only",()=>{
  const {result} = addPizza(emptyCart(),{item:"half Ay Chihuahua and half Balboa Island",size:"large"},menu);
  const reply = voiceReply(result,menu,{ay_chihuahua:"eye chee-WAH-wah",balboa_island:"bal-BOH-ah EYE-land"});
  expect(reply.say).toContain("half eye chee-WAH-wah and half bal-BOH-ah EYE-land");
  expect(reply.readback).toBe(reply.say);
  expect(result.readback).toContain("Ay Chihuahua");
  expect(reply.lines).toEqual(result.lines);
  expect(reply.total).toBe(result.total);
});

test("spelling edits survive reopening, merge and clear",()=>{
  const folder = mkdtempSync(join(tmpdir(),"pronunciation-"));
  try {
    const file = join(folder,"names.json");
    const store = pronunciationStore(file);
    expect(store.read()).toEqual({});
    store.save({oaxaca:" wah-HAH-kah "});
    store.save({baja:"BAH-hah"});
    expect(pronunciationStore(file).read()).toEqual({oaxaca:"wah-HAH-kah",baja:"BAH-hah"});
    expect(store.save({oaxaca:""})).toEqual({baja:"BAH-hah"});
    expect(()=>store.save({unknown:"test"})).toThrow();
    expect(()=>store.save({baja:"<audio>"})).toThrow();
    expect(store.read()).toEqual({baja:"BAH-hah"});
  } finally { rmSync(folder,{recursive:true,force:true}); }
});

test("editor writes require local origin and are disabled on the staff pilot", async()=>{
  const req = new Request("http://localhost:3000/api/pronunciations",{method:"POST",headers:{origin:"https://example.invalid"}});
  expect((await POST(req)).status).toBe(403);
  vi.stubEnv("PIZZA_MODE","pilot");
  expect((await POST(req)).status).toBe(404);
});

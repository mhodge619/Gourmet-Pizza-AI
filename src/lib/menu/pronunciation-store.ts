import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { menu } from "./load";
import { pronunciationSchema, voiceReply, type Pronunciations } from "./pronunciations";

export const spellingList = pronunciationSchema(menu);

export function pronunciationStore(file: string) {
  function read(): Pronunciations {
    try {
      const raw = JSON.parse(readFileSync(file,"utf8"));
      return spellingList.parse(raw);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
      throw error;
    }
  }

  function save(changes: Pronunciations) {
    const next = read();
    for (const [id,value] of Object.entries(spellingList.parse(changes))) {
      if (value) next[id] = value;
      else delete next[id];
    }
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file + ".tmp", JSON.stringify(next,null,2) + "\n");
    renameSync(file + ".tmp",file);
    return next;
  }
  return {read,save};
}

export const pronunciations = pronunciationStore("data/runtime/pronunciations.json");

export function spokenReply<T extends {say:string; readback?:string}>(reply: T) {
  // A damaged preference file must never make an already-applied cart edit look unsuccessful.
  try { return voiceReply(reply,menu,pronunciations.read()); }
  catch { return reply; }
}

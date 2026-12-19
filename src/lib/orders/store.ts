import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { emptyCart } from "../cart/cart";
import { hosted, pilot } from "../staff/access";
import { changeKitchen, initialKitchen, kitchenSchema, type KitchenCommand } from "../kitchen/state";
import { decide, type Draft, type Order } from "./order";

export function createStore(file: string) {
  const drafts = new Map<string, Draft>();
  let pending = Promise.resolve();

  const kitchenFile = join(dirname(file), "kitchen.json");
  async function save(value: unknown, target = file) {
    // A failed write must leave the last complete file intact.
    await writeFile(target + ".tmp", JSON.stringify(value, null, 2) + "\n");
    await rename(target + ".tmp", target);
  }

  async function readKitchen() {
    try {
      const result = kitchenSchema.safeParse(JSON.parse(await readFile(kitchenFile, "utf8")));
      if (!result.success) throw new Error("Invalid kitchen settings");
      return result.data;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      await mkdir(dirname(file), { recursive: true });
      await save(initialKitchen, kitchenFile);
      return initialKitchen;
    }
  }

  async function read(): Promise<Order[]> {
    try {
      const data = JSON.parse(await readFile(file, "utf8"));
      if (!Array.isArray(data)) throw new Error("Expected an array of orders.");
      return data;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      await mkdir(dirname(file), { recursive: true });
      await save([]);
      return [];
    }
  }

  // Serialize the entire read/change/write cycle, including concurrent retries.
  function serialize<T>(job: () => Promise<T>): Promise<T> {
    const result = pending.then(job);
    pending = result.then(() => undefined, () => undefined);
    return result;
  }

  function queue<T>(job: (orders: Order[]) => T | Promise<T>) {
    return serialize(() => read().then(job));
  }

  function session<T>(sessionId: string, run: (draft: Draft, nextId: () => string) => T) {
    return queue(async orders => {
      const index = orders.findIndex(o => o.sessionId === sessionId);
      const order = orders[index];
      const kitchen = await readKitchen();
      const draft: Draft = order ? {
        sessionId, order, customer: order.customer, reviewed: true, kitchen,
        cart: { lines: order.lines, flags: order.staff_notes, allergy_flag: order.allergy_flag, nextId: 1 },
      } : { sessionId, cart: emptyCart(), reviewed: false, ...drafts.get(sessionId), kitchen };

      const result = run(draft, () => {
        const used = new Set(orders.map(o => o.id));
        for (let n = 101; n <= 1100; n++) {
          const id = "G-" + String(n % 1000).padStart(3, "0");
          if (!used.has(id)) return id;
        }
        throw new Error("All three-digit order numbers are in use.");
      });
      if (draft.order) {
        if (draft.order !== order) {
          orders[index < 0 ? orders.length : index] = draft.order;
          await save(orders);
        }
        drafts.delete(sessionId);
      } else if (draft.cart.lines.length || draft.cart.flags.length || draft.customer || draft.cart.nextId > 1) {
        drafts.set(sessionId, draft);
      }
      return result;
    });
  }

  return {
    session,
    kitchen: () => serialize(readKitchen),
    updateKitchen: (action: KitchenCommand) => serialize(async () => {
      const next = changeKitchen(await readKitchen(), action, new Date().toISOString());
      await save(next, kitchenFile);
      return next;
    }),
    list: () => queue(orders => orders),
    reset: () => queue(async () => {
      await save(initialKitchen, kitchenFile);
      await save([]);
      drafts.clear();
    }),
    bySession: (id: string) => queue(orders => orders.find(o => o.sessionId === id)),
    decision: (id: string, input: Parameters<typeof decide>[1]) => queue(async orders => {
      const i = orders.findIndex(o => o.id === id);
      if (i === -1) return undefined;
      const result = decide(orders[i], input);
      if (typeof result === "string") return result;
      orders[i] = result;
      await save(orders);
      return result;
    }),
  };
}

export type Store = ReturnType<typeof createStore>;
// Next compiles routes separately. They must share one draft map and write queue.
const runtime = globalThis as typeof globalThis & { pizzaKitchenStore?: Store; pilotStore?: Store };
export const store = pilot()
  ? runtime.pilotStore ??= createStore(hosted() ? "/data/pilot/orders.json" : join(process.cwd(), "data/runtime/pilot/orders.json"))
  : runtime.pizzaKitchenStore ??= createStore(join(process.cwd(), "data/runtime/orders.json"));

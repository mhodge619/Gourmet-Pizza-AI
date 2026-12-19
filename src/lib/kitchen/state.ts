import { z } from "zod";

const minutes = z.int().min(5).max(120);
export const kitchenSchema = z.strictObject({
  pickup_wait_minutes: minutes.nullable(),
  accepting_orders: z.boolean(),
  updated_at: z.iso.datetime().nullable(),
});
export type Kitchen = z.infer<typeof kitchenSchema>;
export const initialKitchen: Kitchen = {
  pickup_wait_minutes: null, accepting_orders: true, updated_at: null,
};

export const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("set"), minutes }),
  z.strictObject({ action: z.literal("adjust"), delta: z.literal([-5, 5]) }),
  z.strictObject({ action: z.literal("clear") }),
  z.strictObject({ action: z.literal("pause") }),
  z.strictObject({ action: z.literal("resume") }),
]);
export type KitchenCommand = z.infer<typeof command>;

export function changeKitchen(current: Kitchen, input: KitchenCommand, now: string): Kitchen {
  const action = command.parse(input);
  const next = { ...current, updated_at: now };
  switch (action.action) {
    case "set": next.pickup_wait_minutes = action.minutes; break;
    case "clear": next.pickup_wait_minutes = null; break;
    case "adjust":
      // An unset estimate has no starting point. Staff must choose a time first.
      if (current.pickup_wait_minutes === null) return current;
      next.pickup_wait_minutes = Math.max(5, Math.min(120, current.pickup_wait_minutes + action.delta));
      break;
    case "pause": next.accepting_orders = false; break;
    case "resume": next.accepting_orders = true; break;
  }
  return next;
}

import type { priceLine } from "../pricing/price";

export type Placement = "whole" | "left" | "right";
export type Topping = { name: string; placement?: Placement; amount?: "normal" | "double" };
export type Input = {
  item: string; quantity?: number; variant?: string; size?: string;
  dough?: string; style?: string; sauce?: string; cheese?: string;
  choices?: Record<string,string>; notes?: string;
  add_toppings?: Topping[]; remove_ingredients?: string[];
};
export type Update = Partial<Omit<Input,"item" | "variant">> & {
  line_id: string; remove_toppings?: string[]; restore_ingredients?: string[];
};
export type Addition = { ingredient: string; placement: Placement; amount: "normal" | "double" };
export type Line = {
  second_half?: { item_id: string; choices: Record<string,string> };
  line_id: string; item_id: string; quantity: number; notes: string;
  size_id?: string; variant_id?: string; dough_id?: string; style_id?: string;
  sauce_id?: string; cheese_id?: string; choices: Record<string,string>;
  add: Addition[]; remove: string[];
};
export type PricedLine = Line & { price: ReturnType<typeof priceLine> };
export type Flag = { category: "allergy" | "staff_request" | "special_request" | "price_question" | "other"; details: string };
export type Cart = { lines: PricedLine[]; nextId: number; flags: Flag[]; allergy_flag: boolean };

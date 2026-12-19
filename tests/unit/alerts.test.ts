import { expect, test } from "vitest";
import { newArrivals } from "../../src/app/dashboard/alerts";
import type { Order } from "../../src/lib/orders/order";

const order = (id: string, status: Order["status"], allergy = false) =>
  ({ id, sessionId: "s-" + id, status, allergy_flag: allergy }) as Order;

test("first load never chimes for orders that were already waiting", () => {
  expect(newArrivals(undefined, [order("G-101", "pending_review")])).toEqual([]);
});

test("only orders not seen before that still need a decision count as new", () => {
  const seen = new Set(["s-G-101"]);
  const orders = [
    order("G-101", "pending_review"),
    order("G-102", "pending_review"),
    order("G-103", "needs_attention"),
    order("G-104", "approved"),
    order("G-105", "pending_review", true),
  ];
  expect(newArrivals(seen, orders)).toEqual([
    { id: "G-102", urgent: false },
    { id: "G-103", urgent: true },
    { id: "G-105", urgent: true },
  ]);
});

test("after a reset, a reused order number counts as new again", () => {
  expect(newArrivals(new Set(), [order("G-101", "pending_review")])).toEqual([{ id: "G-101", urgent: false }]);
});

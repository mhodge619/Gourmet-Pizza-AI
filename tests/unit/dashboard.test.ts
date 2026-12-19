import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { lineDetails, money, sourceText, ticketLabels } from "../../src/app/dashboard/labels";
import Ticket from "../../src/app/dashboard/ticket";
import { addPizza, emptyCart, flagForStaff } from "../../src/lib/cart/cart";
import type { Cart } from "../../src/lib/cart/types";
import { menu } from "../../src/lib/menu/load";
import { ticket, type Order } from "../../src/lib/orders/order";

const labels = ticketLabels(menu);

function render(cart: Cart, called_back = false) {
  const fields = ticket(cart);
  const order: Order = {
    ...fields, sessionId: "test", id: "G-123", createdAt: "2026-12-13T01:00:00Z", history: [],
    status: fields.needs_attention ? "needs_attention" : "pending_review", called_back,
    customer: { first_name: "Demo", callback_phone: "9095550101", order_type: "pickup" },
  };
  return renderToStaticMarkup(createElement(Ticket, {
    order, labels, offline: false, decide: async () => {},
  }));
}

test("ticket shows placement, double portions, removals, notes and stored price sources", () => {
  const { cart } = addPizza(emptyCart(),{
    item: "Aloha", size: "large", remove_ingredients: ["onions"], notes: "Cut in squares",
    add_toppings: [
      {name:"olives",placement:"left"}, {name:"spinach",placement:"right"},
      {name:"mushrooms",placement:"whole",amount:"double"},
    ],
  },menu);
  const line = cart.lines[0];
  const details = lineDetails(line,labels);
  expect(details.additions.map(row => row.side)).toEqual(["whole","left","right"]);
  expect(details.additions[0].foods).toContain("Double");
  const html = render(cart);
  expect(html).toContain("NO " + labels.names[line.remove[0]]);
  expect(html).toContain(line.notes);
  expect(html).toContain("Price breakdown");
  expect(html).toContain(sourceText(line.price.statuses));
  expect(html).toContain(money(line.price.total));
});

test("pending charges and dietary requests stay visible on a ticket", () => {
  const { cart } = addPizza(emptyCart(),{
    item:"byo",size:"large",cheese:"vegan cheese",dough:"gluten free",
  },menu);
  const html = render(cart);
  for (const label of ["PRICE PENDING","GF","VEGAN REQ","Known amount","Pending"])
    expect(html).toContain(label);
  expect(money(null)).toBe("Pending");
  const details = lineDetails(cart.lines[0],labels);
  expect(details.options).not.toContain(labels.names[labels.defaultCheese!]);
});

test("allergy details block approval until a callback is recorded", () => {
  const { cart } = addPizza(emptyCart(),{ item:"say cheese",size:"ten" },menu);
  const details = "Demo caller mentioned a tree nut allergy";
  const flagged = flagForStaff(cart,{ category:"allergy",details },menu).cart;
  const before = render(flagged);
  expect(before).toContain("ALLERGY");
  expect(before).toContain(details);
  expect(before).toContain("Mark called back");
  expect(before).toMatch(/<button[^>]* disabled=""[^>]*>Approve/);
  const after = render(flagged,true);
  expect(after).toContain("Callback recorded");
  expect(after).toContain(">Approve</button>");
  expect(after).not.toMatch(/<button[^>]* disabled=""[^>]*>Approve/);
});

test("printed kitchen ticket is plain text with allergy, removals and approval", async () => {
  const { kitchenTicket } = await import("../../src/app/dashboard/print");
  const flagged = flagForStaff(emptyCart(),{ category: "allergy", details: "tree nut allergy" },menu).cart;
  const { cart } = addPizza(flagged,{ item: "Sacramento", size: "large", remove_ingredients: ["cashews"],
    add_toppings: [{ name: "olives", placement: "left" }] },menu);
  const fields = ticket(cart);
  const order: Order = {
    ...fields, sessionId: "test", id: "G-124", createdAt: "2026-12-13T01:00:00Z", status: "approved", called_back: true,
    history: [{ action: "called_back", at: "2026-12-13T01:02:00Z" }, { action: "approve", at: "2026-12-13T01:03:00Z" }],
    customer: { first_name: "Demo", callback_phone: "9095550101", order_type: "pickup" },
  };
  const text = kitchenTicket(order,labels).join("\n");
  expect(text).toContain("ORDER G-124");
  expect(text).toContain("(909) 555-0101");
  expect(text).toContain("*** ALLERGY ***");
  expect(text).toContain("tree nut allergy");
  expect(text).toContain("1 x Sacramento");
  expect(text).toContain("NO CASHEWS");
  expect(text).toContain("ADD LEFT HALF: Black olives");
  expect(text).toContain("Approved by staff");
  expect(text).toMatch(/Subtotal \$\d+\.\d\d before tax/);
  expect(text).toMatch(/Sales tax \$\d+\.\d\d/);
  expect(text).toMatch(/Total with tax \$\d+\.\d\d/);
  const html = render(cart);
  expect(html).not.toContain("Print ticket"); // only approved orders can be printed
});

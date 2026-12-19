import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { KitchenControls } from "../../src/app/dashboard/pickup-wait";
import { changeKitchen, initialKitchen, type Kitchen } from "../../src/lib/kitchen/state";

const now = "2026-12-13T12:00:00.000Z";
const set = (minutes: number) => changeKitchen(initialKitchen,{action:"set",minutes},now);

test("wait accepts whole minutes only, clamps adjustments and leaves unknown time unset", () => {
  for (const n of [4,121,20.5]) expect(() => set(n)).toThrow();
  expect(changeKitchen(initialKitchen,{action:"adjust",delta:5},now)).toEqual(initialKitchen);
  expect(changeKitchen(set(8),{action:"adjust",delta:-5},now)).toEqual(set(5));
  expect(changeKitchen(set(119),{action:"adjust",delta:5},now)).toEqual(set(120));
  expect(changeKitchen(set(25),{action:"adjust",delta:5},now)).toEqual(set(30));
  expect(initialKitchen.updated_at).toBeNull();
});

test("panel renders unset, active and paused states with staff controls", () => {
  const panel = (state: Kitchen) => renderToStaticMarkup(<KitchenControls state={state} disabled={false} change={vi.fn()} />);
  for (const label of ["Pickup wait","Not set","Accepting orders","−5","+5","25 min","30 min","40 min","Clear","Last updated"])
    expect(panel(initialKitchen)).toContain(label);
  expect(panel(set(35))).toContain("35 min");
  const paused = panel(changeKitchen(set(30),{action:"pause"},now));
  expect(paused).toContain('role="alert"');
  expect(paused).toContain("Temporarily paused");
});

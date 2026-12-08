// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ExpandableMap } from "../components/map/ExpandableMap";

afterEach(cleanup);

describe("ExpandableMap", () => {
  it("preserves the same map container while opening and closing the full-screen dialog", () => {
    const { container } = render(
      <ExpandableMap forecastControls={<div>Forecast timeline</div>}>
        <div data-testid="map-canvas" />
      </ExpandableMap>,
    );

    const dialog = container.querySelector("dialog")!;
    // jsdom does not implement the browser's modal top layer.
    Object.defineProperty(dialog, "showModal", {
      configurable: true,
      value: () => dialog.setAttribute("open", ""),
    });
    Object.defineProperty(dialog, "close", {
      configurable: true,
      value: () => dialog.removeAttribute("open"),
    });

    const canvas = screen.getByTestId("map-canvas");
    const originalParent = canvas.parentElement;

    fireEvent.click(screen.getByRole("button", { name: "Open full-screen map" }));

    expect(dialog.open).toBe(true);
    expect(dialog.classList.contains("is-expanded")).toBe(true);
    expect(screen.getByTestId("map-canvas")).toBe(canvas);
    expect(canvas.parentElement).toBe(originalParent);
    expect(screen.getByText("Forecast timeline")).toBeTruthy();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.click(screen.getByRole("button", { name: "Close expanded map" }));

    expect(dialog.open).toBe(true);
    expect(dialog.classList.contains("is-expanded")).toBe(false);
    expect(screen.getByTestId("map-canvas")).toBe(canvas);
    expect(canvas.parentElement).toBe(originalParent);
    expect(screen.queryByText("Forecast timeline")).toBeNull();
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});

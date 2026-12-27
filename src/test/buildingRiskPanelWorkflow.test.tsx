import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BuildingRiskPanel } from "@/components/dashboard/BuildingRiskPanel";

describe("building risk prevention demo workflow", () => {
  it("allows local human-review transitions and requires a resolution note", () => {
    render(<BuildingRiskPanel />);

    fireEvent.click(screen.getByRole("button", { name: "Acknowledge review" }));
    expect(screen.getByText("LOCAL DEMO · acknowledged")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Start review" }));
    expect(screen.getByLabelText(/Resolution note/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Resolve demo case" }));
    expect(screen.getByText(/at least 8 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Resolution note/i), {
      target: { value: "Inspection record reviewed" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Resolve demo case" }));
    expect(screen.getByText("LOCAL DEMO · resolved")).toBeTruthy();
    expect(screen.getByText(/LOCAL STATE ONLY · NOT SAVED · NO NOTIFICATION OR DISPATCH/i)).toBeTruthy();
  });

  it("resets the local demo case when a different synthetic building is selected", () => {
    render(<BuildingRiskPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Acknowledge review" }));
    fireEvent.change(screen.getByLabelText(/Select a synthetic building/i), { target: { value: "1" } });
    expect(screen.getByText("LOCAL DEMO · open")).toBeTruthy();
  });
});

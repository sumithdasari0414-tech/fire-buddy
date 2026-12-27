import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CitizenPortal from "@/pages/CitizenPortal";

describe("citizen portal safety boundary", () => {
  it("provides general information and clearly states that it is not an emergency reporting service", () => {
    render(<MemoryRouter><CitizenPortal /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Public safety information" })).toBeTruthy();
    expect(screen.getByText(/Not an emergency reporting service/i)).toBeTruthy();
    expect(screen.getByText(/does not accept SOS reports/i)).toBeTruthy();
    expect(screen.getByText(/call 112/i)).toBeTruthy();
  });

  it("does not expose an SOS submission, caller tracking, or chat control", () => {
    render(<MemoryRouter><CitizenPortal /></MemoryRouter>);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("link", { name: /SOS|report|chat|track caller/i })).toBeNull();
  });

  it("links to the separate command-centre demonstration", () => {
    render(<MemoryRouter><CitizenPortal /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Command demo/i }).getAttribute("href")).toBe("/");
  });
});

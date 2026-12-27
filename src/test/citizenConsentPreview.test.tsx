import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CitizenConsentPreview from "@/components/citizen/CitizenConsentPreview";

describe("citizen consent preview", () => {
  it("defaults to no location sharing and no evidence consent", () => {
    render(<CitizenConsentPreview />);
    expect(screen.getByRole("radio", { name: /do not share location/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /optional evidence attachment consent/i })).not.toBeChecked();
    expect(screen.getByText(/nothing is collected, saved, uploaded, or sent/i)).toBeTruthy();
  });

  it("allows the user to choose location precision and optional evidence consent locally", () => {
    render(<CitizenConsentPreview />);
    fireEvent.click(screen.getByRole("radio", { name: /approximate location/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /optional evidence attachment consent/i }));
    expect(screen.getByRole("radio", { name: /approximate location/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /optional evidence attachment consent/i })).toBeChecked();
    expect(screen.getByText(/not a recorded consent or an SOS submission/i)).toBeTruthy();
  });
});

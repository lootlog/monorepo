import { initializeTestTranslations } from "@/lib/testing/i18n";
// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MultiSelect } from "./multi-select";

await initializeTestTranslations({ "common.removeOption": "Usuń {{label}}" });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("MultiSelect", () => {
  it("shows search failure instead of empty or stale results while preserving selected values", () => {
    render(
      <MultiSelect
        controlledSearch
        errorMessage="Wyszukiwarka niedostępna"
        onValueChange={() => {}}
        options={[
          { value: "selected", label: "Wybrany" },
          { value: "stale", label: "Nieaktualny wynik" },
        ]}
        searchValue="potwór"
        value={["selected"]}
      />,
    );
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByRole("alert").textContent).toBe(
      "Wyszukiwarka niedostępna",
    );
    expect(screen.queryByText("common.noResults")).toBeNull();
    expect(
      screen.queryByRole("option", { name: "Nieaktualny wynik" }),
    ).toBeNull();
    expect(screen.getByText("Wybrany")).toBeTruthy();
  });

  it("renders its custom popover trigger without native button warnings", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    render(<MultiSelect onValueChange={() => {}} options={[]} value={[]} />);

    expect(consoleError.mock.calls.flat().join(" ")).not.toContain(
      "expected a native <button>",
    );
  });

  it("distinguishes an untouched search from an empty result", () => {
    render(
      <MultiSelect
        controlledSearch
        onSearchChange={() => {}}
        onValueChange={() => {}}
        options={[]}
        searchValue=""
        value={[]}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));

    expect(screen.getByText("common.startTypingToSearch")).toBeTruthy();
    expect(screen.queryByText("common.noResults")).toBeNull();
  });

  it("asks for the minimum query length before showing an empty result", () => {
    render(
      <MultiSelect
        controlledSearch
        minimumSearchLength={2}
        onSearchChange={() => {}}
        onValueChange={() => {}}
        options={[]}
        searchPlaceholder="Szukaj..."
        searchValue=""
        value={[]}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.change(screen.getByPlaceholderText("Szukaj..."), {
      target: { value: "a" },
    });

    expect(screen.getByText("common.searchMinimumCharacters")).toBeTruthy();
    expect(screen.queryByText("common.noResults")).toBeNull();
  });

  it("keeps selected labels when remote options are replaced", () => {
    const sharedProps = {
      onValueChange: () => {},
      placeholder: "Wybierz graczy",
      value: ["player-1"],
    };

    const { rerender } = render(
      <MultiSelect
        {...sharedProps}
        options={[{ label: "Freaky nikky", value: "player-1" }]}
      />,
    );

    expect(screen.getByText("Freaky nikky")).toBeTruthy();

    rerender(
      <MultiSelect
        {...sharedProps}
        options={[{ label: "Inny gracz", value: "player-2" }]}
      />,
    );

    expect(screen.getByText("Freaky nikky")).toBeTruthy();
  });

  it("uses the last label when remote options contain duplicate values", () => {
    render(
      <MultiSelect
        onValueChange={() => {}}
        value={["player-1"]}
        options={[
          { label: "Old name", value: "player-1" },
          { label: "New name", value: "player-1" },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "Usuń New name" })).toBeTruthy();
  });

  it("refreshes a selected label when the same remote option changes", () => {
    const sharedProps = {
      onValueChange: () => {},
      value: ["player-1"],
    };

    const { rerender } = render(
      <MultiSelect
        {...sharedProps}
        options={[{ label: "Old name", value: "player-1" }]}
      />,
    );

    rerender(
      <MultiSelect
        {...sharedProps}
        options={[{ label: "New name", value: "player-1" }]}
      />,
    );

    expect(screen.queryByText("Old name")).toBeNull();
    expect(screen.getByRole("button", { name: "Usuń New name" })).toBeTruthy();
  });

  it("updates controlled-search text immediately while the query value is debounced", () => {
    const onSearchChange = vi.fn();

    render(
      <MultiSelect
        controlledSearch
        emptyMessage="Brak wyników"
        onSearchChange={onSearchChange}
        onValueChange={() => {}}
        options={[]}
        placeholder="Wybierz potwory"
        searchPlaceholder="Szukaj..."
        searchValue=""
        value={[]}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    const searchInput = screen.getByPlaceholderText("Szukaj...");

    if (!(searchInput instanceof HTMLInputElement))
      throw new Error("Missing search input");

    fireEvent.change(searchInput, { target: { value: "Quet" } });

    expect(searchInput.value).toBe("Quet");
    expect(onSearchChange).toHaveBeenCalledWith("Quet");
  });

  it("selects an option through the Base UI control", () => {
    const onValueChange = vi.fn();

    render(
      <MultiSelect
        commandSearch
        onValueChange={onValueChange}
        options={[
          { label: "Alpha", value: "alpha" },
          { label: "Beta", value: "beta" },
        ]}
        value={[]}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "Alpha" }));

    expect(onValueChange).toHaveBeenCalledWith(["alpha"]);
  });

  it("clears selected options", () => {
    const onValueChange = vi.fn();

    render(
      <MultiSelect
        onValueChange={onValueChange}
        options={[{ label: "Alpha", value: "alpha" }]}
        value={["alpha"]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "common.clear" }));

    expect(onValueChange).toHaveBeenCalledOnce();
    expect(onValueChange).toHaveBeenCalledWith([]);
  });

  it("keeps an option picked from a controlled search after the search clears", () => {
    const SearchedSelect = () => {
      const [value, setValue] = useState<string[]>([]);
      const [search, setSearch] = useState("");

      return (
        <MultiSelect
          controlledSearch
          onSearchChange={setSearch}
          onValueChange={setValue}
          options={
            search.length > 0
              ? [{ label: "Tezcatlipoca", value: "template:75381" }]
              : []
          }
          searchPlaceholder="Szukaj..."
          searchValue={search}
          value={value}
        />
      );
    };

    render(<SearchedSelect />);

    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.change(screen.getByPlaceholderText("Szukaj..."), {
      target: { value: "tez" },
    });
    fireEvent.click(screen.getByRole("option", { name: "Tezcatlipoca" }));

    expect(
      screen.getByRole("button", { name: "Usuń Tezcatlipoca" }),
    ).toBeTruthy();
  });

  it("does not open when disabled", () => {
    render(
      <MultiSelect
        disabled
        onValueChange={() => {}}
        options={[{ label: "Alpha", value: "alpha" }]}
        value={[]}
      />,
    );

    const input = screen.getByRole("combobox");
    fireEvent.click(input);

    expect(input.getAttribute("aria-expanded")).toBe("false");
  });
});

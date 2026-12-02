import { FolderPlus } from "lucide-react";
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@lootlog/ui/components/combobox";
import { t } from "@/i18n/messages";
import { foldForMatch, matchesAllWords } from "@/lib/highlight-segments";

type FolderOption = { name: string; isNew: boolean };

type TestItemFolderFieldProps = {
  id: string;
  value: string;
  folders: ReadonlyArray<string>;
  onChange: (folder: string) => void;
};

export function TestItemFolderField({
  id,
  value,
  folders,
  onChange,
}: TestItemFolderFieldProps) {
  const typed = value.trim();

  const isExisting = folders.some(
    (folder) => foldForMatch(folder) === foldForMatch(typed),
  );

  const options: FolderOption[] = [
    ...folders
      .filter((folder) => isExisting || matchesAllWords(folder, typed))
      .map((name) => ({ name, isNew: false })),
    ...(typed === "" || isExisting ? [] : [{ name: typed, isNew: true }]),
  ];

  return (
    <Combobox
      items={options}
      filteredItems={options}
      value={null}
      inputValue={value}
      itemToStringLabel={(option: FolderOption) => option.name}
      onInputValueChange={(nextValue, details) => {
        if (details.reason === "input-change") onChange(nextValue);
      }}
      onValueChange={(option) => {
        if (option) onChange(option.name);
      }}
    >
      <ComboboxInput
        id={id}
        autoComplete="off"
        maxLength={60}
        placeholder={t("itemCreator.noFolder")}
        className="w-full"
      />
      {options.length > 0 ? (
        <ComboboxContent>
          <ComboboxList aria-label={t("itemCreator.folders")}>
            {options.map((option) => (
              <ComboboxItem
                key={`${option.isNew}-${option.name}`}
                value={option}
              >
                {option.isNew ? (
                  <>
                    <FolderPlus aria-hidden="true" />
                    <span className="min-w-0 truncate">
                      {t("itemCreator.createFolder", { name: option.name })}
                    </span>
                  </>
                ) : (
                  <span className="min-w-0 truncate">{option.name}</span>
                )}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      ) : null}
    </Combobox>
  );
}

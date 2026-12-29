import { render } from "@testing-library/react";
import { Profiler, type ComponentType, type ReactNode } from "react";

export const renderSettingsTab = (
  tab: ReactNode,
  wrapper: ComponentType<{ children: ReactNode }>,
) => {
  let commits = 0;

  return render(
    <Profiler
      id="settings"
      onRender={() => {
        commits += 1;

        if (commits > 20)
          throw new Error(
            "Settings repeatedly reset their form without input changes",
          );
      }}
    >
      {tab}
    </Profiler>,
    { wrapper },
  );
};

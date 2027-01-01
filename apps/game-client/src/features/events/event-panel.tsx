import { splitEventWindow } from "./split-event-window";
import { EventTabs } from "./event-tabs";
import { useState, type ReactNode } from "react";
import {
  Bell,
  BellRing,
  Columns2,
  Minus,
  Settings2,
  Maximize2,
} from "lucide-react";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";
import type { Monster } from "./event-selection";
import { EventSelect } from "./event-select";
import { EventAlertOptions } from "./event-alert-options";
import { EventDisplayOptions } from "./event-display-options";
import { EventTarget } from "./event-target";
import { alertMode, useEventPreferences } from "./event-preferences";

const t = getFixedT("events");

type PanelProps = {
  secondary: boolean;
  mobile: boolean;
  target: Monster | undefined;
  other: Monster | undefined;
  targets: Monster[];
  guildName: string;
  connected: boolean;
  shared: boolean;
  onClose: () => void;
  onSelect: (targetId: string, secondaryId?: string) => void;
  guildPicker: ReactNode;
  children: ReactNode;
};

export function EventPanel({
  secondary,
  mobile,
  target,
  other,
  targets,
  guildName,
  connected,
  shared,
  onClose,
  onSelect,
  guildPicker,
  children,
}: PanelProps) {
  const [sheet, setSheet] = useState<"settings" | "alerts" | null>(null);
  const [mini, setMini] = useState(false);
  const collapsed = !mobile && mini;
  const { values } = useEventPreferences();

  const alerts = target && alertMode(values, target) !== "muted";
  const available = targets.filter((tar) => tar !== other);

  const title = target
    ? other || collapsed
      ? target.name
      : target.eventName
    : t("title");

  const select = (id: string) => {
    if (secondary && other) onSelect(other.id, id);
    else onSelect(id, other?.id);
    setSheet(null);
  };

  const multipleEvents = available.some(
    (item) => item.eventId !== target?.eventId,
  );

  const next =
    available.find(
      (item) => item !== target && item.eventId === target?.eventId,
    ) ?? available.find((item) => item !== target);

  const choice = available.map((item) => ({
    id: item.id,
    name: multipleEvents ? item.eventName + " · " + item.name : item.name,
  }));

  function settings() {
    return sheet === "settings" ? (
      <>
        <strong className="ll:block">
          {t("locationContext", { guild: guildName, world: target?.world })}
        </strong>
        {choice.length > 1 && (
          <EventSelect
            label={t("target")}
            items={choice}
            value={target?.id ?? ""}
            onChange={select}
          />
        )}
        {target && next && !other && !mobile && (
          <Button
            variant="outline"
            size="xs"
            onClick={(e) => {
              splitEventWindow(e.currentTarget);
              onSelect(target.id, next.id);
              setSheet(null);
            }}
          >
            <Columns2 />
            {t("split")}
          </Button>
        )}
        <EventDisplayOptions />
        <p className="ll:text-muted-foreground">{t("guardHint")}</p>
      </>
    ) : sheet === "alerts" && target ? (
      <EventAlertOptions
        targetRef={target}
        name={target.name}
        targets={targets}
      />
    ) : null;
  }

  function actions() {
    return (
      <>
        {!mobile && (
          <IconButton
            label={t(collapsed ? "expand" : "collapse")}
            onClick={() => setMini(!mini)}
          >
            {collapsed ? <Maximize2 /> : <Minus />}
          </IconButton>
        )}
        {target && !collapsed && (
          <>
            <IconButton
              label={t("options")}
              active={sheet === "settings"}
              onClick={() => setSheet(sheet === "settings" ? null : "settings")}
            >
              <Settings2 />
            </IconButton>
            <IconButton
              label={t("notifications")}
              active={sheet === "alerts"}
              onClick={() => setSheet(sheet === "alerts" ? null : "alerts")}
            >
              {alerts ? <BellRing /> : <Bell />}
            </IconButton>
          </>
        )}
      </>
    );
  }

  return (
    <DraggableWindow
      id={secondary ? "event-secondary" : "events"}
      title={title}
      isOpen
      onClose={onClose}
      actions={actions()}
      collapsed={collapsed}
      resizable
      minWidth={310}
      minHeight={270}
    >
      <div
        className={
          collapsed
            ? "ll:hidden"
            : "ll:flex ll:h-full ll:min-h-0 ll:flex-col ll:text-xs"
        }
        onKeyDown={(e) => {
          if (sheet && e.key === "Escape") {
            e.stopPropagation();
            setSheet(null);
          }
        }}
      >
        {guildPicker}
        {!connected && (
          <div
            role="status"
            className="ll:shrink-0 ll:px-2 ll:py-1 ll:text-warning"
          >
            {t("offline")}
          </div>
        )}
        {target ? (
          <>
            {sheet ? (
              <Button
                variant="outline"
                size="xs"
                onClick={() => setSheet(null)}
              >
                {t("back")}
              </Button>
            ) : (
              <EventTabs
                target={target}
                other={other}
                multipleEvents={multipleEvents}
                choice={choice}
                onMerge={() => onSelect(target.id)}
                guildName={guildName}
                select={select}
              />
            )}
            <EventTarget
              key={target.guildId + ":" + target.id}
              targetRef={target}
              shared={shared}
              connected={connected}
              guildName={guildName}
              options={settings()}
              showManagement={sheet === "settings"}
            />
          </>
        ) : (
          <div className="ll:flex ll:min-h-0 ll:flex-1 ll:flex-col ll:gap-1 ll:p-1 ll:overflow-y-auto">
            {children}
          </div>
        )}
      </div>
    </DraggableWindow>
  );
}

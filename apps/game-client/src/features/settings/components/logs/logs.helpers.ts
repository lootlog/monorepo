import { isString, once } from "es-toolkit";
import {
  ACTION_TYPE_LABEL_KEYS,
  STATUS_LABEL_KEYS,
  type LogStatusFilter,
} from "@/features/settings/components/logs/logs.constants";
import { translate } from "@/i18n/translation";
import type { LoggedAction, SerializableValue } from "@/store/logs.store";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { isObjectRecord } from "@lootlog/schema/records";

export const stringifyLogValue = (value: SerializableValue): string => {
  return JSON.stringify(value, null, 2) ?? "";
};

const getLogTimeFormatter = once(
  () =>
    // oxlint-disable-next-line react-doctor/js-hoist-intl -- once() builds this formatter a single time, on first use, to keep it off the game load path
    new Intl.DateTimeFormat(PRODUCT_LOCALE, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
);

const getLogDateTimeFormatter = once(
  () =>
    // oxlint-disable-next-line react-doctor/js-hoist-intl -- once() builds this formatter a single time, on first use, to keep it off the game load path
    new Intl.DateTimeFormat(PRODUCT_LOCALE, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
);

export const formatLogTimestamp = (createdAt: string): string => {
  return getLogTimeFormatter().format(new Date(createdAt));
};

export const formatLogDateTime = (createdAt: string): string => {
  return getLogDateTimeFormatter().format(new Date(createdAt));
};

export const getActionLabel = (actionType: string): string => {
  return translate(ACTION_TYPE_LABEL_KEYS[actionType] ?? actionType);
};

export const getStatusLabel = (
  status: LogStatusFilter | LoggedAction["status"],
): string => {
  if (status === "all") {
    return translate("settings.logs.statuses.all");
  }

  return translate(STATUS_LABEL_KEYS[status]);
};

export const getSkipExplanation = ({ status, details }: LoggedAction) => {
  if (
    status !== "skipped" ||
    !isObjectRecord(details) ||
    !isString(details.reason)
  )
    return "";

  return translate(`settings.logs.skipReasons.${details.reason}`, {
    defaultValue: "",
  });
};

const getActionSearchText = (action: LoggedAction) =>
  normalizeSearchText(
    [
      action.actionType,
      getActionLabel(action.actionType),
      getSkipExplanation(action),
      stringifyLogValue(action.payload),
      action.details ? stringifyLogValue(action.details) : "",
      ...action.requests.flatMap((request) => [
        request.method,
        request.endpoint,
        request.status,
        String(request.statusCode ?? ""),
        stringifyLogValue(request.payload),
        stringifyLogValue(request.response),
      ]),
    ].join(" "),
  );

export const createLogFilter = () => {
  let searchText: WeakMap<LoggedAction, string> | undefined;

  return (
    actions: readonly LoggedAction[],
    actionTypeFilter: string,
    statusFilter: LogStatusFilter,
    searchTerm: string,
  ) => {
    const query = normalizeSearchText(searchTerm);

    if (!query) searchText = undefined;

    const filtered = actions.filter((action) => {
      if (actionTypeFilter !== "all" && action.actionType !== actionTypeFilter)
        return false;

      if (statusFilter !== "all" && action.status !== statusFilter)
        return false;

      if (!query) return true;
      searchText ??= new WeakMap();
      let text = searchText.get(action);

      if (text === undefined) {
        text = getActionSearchText(action);
        searchText.set(action, text);
      }

      return text.includes(query);
    });

    return filtered.length === actions.length ? actions : filtered;
  };
};

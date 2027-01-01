import { storageKey } from "@/lib/storage-key";
import { getUtf8ByteLength } from "@/lib/utf8-byte-length";
import { create } from "zustand";

export const LOGS_STORAGE_KEY = storageKey("ll:logs:state");

export const LOGS_CAP = 200;

export const LOGS_BYTE_CAP = 5 * 1024 * 1024;

let nextLogSequence = 0;

export type LogActionType = string;

export type LogEntryStatus = "success" | "error" | "partial" | "skipped";

export type LogRequestStatus = "success" | "error";

type SerializablePrimitive = boolean | number | string | null;

export type SerializableValue =
  | SerializablePrimitive
  | SerializableValue[]
  | { [key: string]: SerializableValue };

export type LoggedApiRequest = {
  id: string;
  createdAt: string;
  method: string;
  endpoint: string;
  payload: SerializableValue;
  response: SerializableValue;
  statusCode: number | null;
  status: LogRequestStatus;
};

export type LoggedAction = {
  id: string;
  createdAt: string;
  actionType: LogActionType;
  status: LogEntryStatus;
  payload: SerializableValue;
  details?: SerializableValue;
  requests: LoggedApiRequest[];
};

type AppendActionInput = {
  actionType: LogActionType;
  payload: SerializableValue;
  details?: SerializableValue;
  status?: LogEntryStatus;
};

type UpdateActionInput = {
  actionId: string;
  status: LogEntryStatus;
  details?: SerializableValue;
};

type AppendRequestInput = {
  actionId: string;
  method: string;
  endpoint: string;
  payload: SerializableValue;
  response: SerializableValue;
  statusCode: number | null;
  status: LogRequestStatus;
};

type LogsState = {
  actions: LoggedAction[];
  appendAction: (input: AppendActionInput) => string;
  updateAction: (input: UpdateActionInput) => void;
  appendRequest: (input: AppendRequestInput) => void;
  clearActions: () => void;
};

const clearPersistedLogsStorage = () => {
  window.localStorage.removeItem(LOGS_STORAGE_KEY);
};

clearPersistedLogsStorage();

const createLogId = (): string => {
  nextLogSequence += 1;

  return `${Date.now()}-${nextLogSequence}`;
};

const serializedByteLengthCache = new WeakMap<LoggedAction, number>();

const getSerializedByteLength = (value: LoggedAction) => {
  const cachedByteLength = serializedByteLengthCache.get(value);

  if (cachedByteLength !== undefined) return cachedByteLength;
  const byteLength = getUtf8ByteLength(JSON.stringify(value));
  serializedByteLengthCache.set(value, byteLength);

  return byteLength;
};

const trimActionRequestsToFit = (
  action: LoggedAction,
  byteCap: number,
): LoggedAction | null => {
  if (getSerializedByteLength(action) <= byteCap) {
    return action;
  }

  let minimumRequestIndex = 0;
  let maximumRequestIndex = action.requests.length;

  while (minimumRequestIndex < maximumRequestIndex) {
    const candidateRequestIndex = Math.floor(
      (minimumRequestIndex + maximumRequestIndex) / 2,
    );

    const candidate = {
      ...action,
      requests: action.requests.slice(candidateRequestIndex),
    };

    if (getSerializedByteLength(candidate) <= byteCap) {
      maximumRequestIndex = candidateRequestIndex;
    } else {
      minimumRequestIndex = candidateRequestIndex + 1;
    }
  }

  const trimmedAction = {
    ...action,
    requests: action.requests.slice(minimumRequestIndex),
  };

  return getSerializedByteLength(trimmedAction) <= byteCap
    ? trimmedAction
    : null;
};

const withRetentionLimits = (actions: LoggedAction[]): LoggedAction[] => {
  const retainedActions: LoggedAction[] = [];
  let retainedBytes = 2;
  const first = Math.max(0, actions.length - LOGS_CAP);

  for (let index = actions.length - 1; index >= first; index -= 1) {
    const sourceAction = actions[index];

    if (!sourceAction) {
      continue;
    }

    const availableBytes = LOGS_BYTE_CAP - retainedBytes;

    const action =
      retainedActions.length === 0
        ? trimActionRequestsToFit(sourceAction, availableBytes)
        : sourceAction;

    if (!action) {
      return [];
    }

    const separatorBytes = retainedActions.length > 0 ? 1 : 0;
    const actionBytes = getSerializedByteLength(action);

    if (retainedBytes + separatorBytes + actionBytes > LOGS_BYTE_CAP) {
      break;
    }

    retainedActions.push(action);
    retainedBytes += separatorBytes + actionBytes;
  }

  return retainedActions.reverse();
};

export const useLogsStore = create<LogsState>()((set) => {
  const changeAction = (
    actionId: string,
    change: (action: LoggedAction) => LoggedAction,
  ) =>
    set((state) => {
      const index = state.actions.findLastIndex(
        (action) => action.id === actionId,
      );

      const action = state.actions[index];

      if (!action) return state;
      const next = change(action);

      if (next === action) return state;

      const actions = state.actions.slice();
      actions[index] = next;

      return { actions: withRetentionLimits(actions) };
    });

  return {
    actions: [],
    appendAction: ({ actionType, payload, details, status = "success" }) => {
      const actionId = createLogId();

      const action: LoggedAction = {
        id: actionId,
        createdAt: new Date().toISOString(),
        actionType,
        status,
        payload,
        details,
        requests: [],
      };

      set((state) => ({
        actions: withRetentionLimits([...state.actions, action]),
      }));

      return actionId;
    },
    updateAction: ({ actionId, status, details }) => {
      changeAction(actionId, (action) => {
        const nextDetails = details ?? action.details;

        if (action.status === status && action.details === nextDetails)
          return action;

        return { ...action, status, details: nextDetails };
      });
    },
    appendRequest: ({
      actionId,
      method,
      endpoint,
      payload,
      response,
      statusCode,
      status,
    }) => {
      const request: LoggedApiRequest = {
        id: createLogId(),
        createdAt: new Date().toISOString(),
        method,
        endpoint,
        payload,
        response,
        statusCode,
        status,
      };

      changeAction(actionId, (action) => ({
        ...action,
        requests: [...action.requests, request],
      }));
    },
    clearActions: () => {
      set({ actions: [] });
    },
  };
});

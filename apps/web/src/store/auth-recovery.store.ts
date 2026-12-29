import { create } from "zustand";

type AuthRecoveryFailure = {
  readonly requiresReauth: boolean;
  readonly status: number | undefined;
};

type AuthRecoveryState = {
  readonly failure: AuthRecoveryFailure | null;
  readonly requireRecovery: (failure: AuthRecoveryFailure) => void;
};

export const useAuthRecoveryStore = create<AuthRecoveryState>((set) => ({
  failure: null,
  requireRecovery: (failure) => set({ failure }),
}));

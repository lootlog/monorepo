import { useThemeReactions } from "@/themes/use-theme-reactions";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { chunk } from "es-toolkit";
import { useGuildWorld } from "@/hooks/context/use-guild-world";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useLootsFilters } from "@/hooks/use-loots-filters";
import { useViewMode } from "@/hooks/use-view-mode";
import { LOOTS_VIEW_MODE_KEY } from "@/features/guild/loots-list/loots-list-layout";
import {
  useResetScrollTop,
  useVirtualInfiniteScroll,
} from "@/hooks/utils/use-virtual-infinite-scroll";
import {
  lootFromSnapshot,
  lootShareFromEvent,
  type Loot,
} from "@/lib/loots/loot-types";
import {
  useGetCurrentUserAccessibleGuilds,
  type LootPageResponseDto,
} from "@lootlog/client/main";
import {
  getLootQueryParams,
  lootListInfiniteQueryOptions,
} from "./loot-list-query";
import {
  applyLootSnapshots,
  clearLootPolicyData,
  lootMatchesListParams,
  patchLoot,
  reconcileActiveLootLists,
} from "./loot-list-cache";

import { createLootListReconciliation } from "./loot-list-reconciliation";

import { useGateway } from "@/hooks/utils/use-gateway";
import {
  getPageScroller,
  useDocumentScrollListener,
  usePageScrollsDocument,
  usePageVirtualizer,
} from "@lootlog/ui/hooks/use-page-scroll";
import { useThemedKey } from "@/themes/adapters";
import { findGuildByRouteId } from "@/lib/current-user-guilds";
import type {
  GuildLootCreatedEventV2,
  GuildLootShareUpdatedEventV2,
} from "@lootlog/protocol/loot-events";
import type { AccessPolicyChange } from "@lootlog/protocol/realtime/access-policy";
import type { LootSnapshotEvent } from "@lootlog/protocol/realtime";
import type { GatewayAccessUpdate, GatewayJoin } from "@/lib/gateway-client";
import {
  hashKey,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const GRID_COLUMNS = 2;

const EMPTY_LOOTS: Loot[] = [];

const lootRowHeight = (width: number) => (width < 411 ? 196 : 208);

const EMPTY_LOOT_IDS: ReadonlySet<Loot["id"]> = new Set();

const ARRIVAL_HIGHLIGHT_MS = 1_600;

type LootsInfiniteData = InfiniteData<LootPageResponseDto>;

const getCurrentGuildId = (
  guilds: Array<{ id: string; vanityUrl?: string | null }> | undefined,
  guildId: string | undefined,
) => findGuildByRouteId(guilds, guildId)?.id ?? guildId;

const hasInitialLoots = (loots: LootsInfiniteData | undefined) =>
  (loots?.pages?.[0]?.items.length ?? 0) > 0;

const hasFetchedPage = (loots: LootsInfiniteData | undefined) =>
  (loots?.pages?.length ?? 0) > 0;

const useLootViewport = () => {
  const [scrollElement, setViewport] = useState<HTMLDivElement | null>(null);
  const [listWidth, setListWidth] = useState(0);

  const setScrollElement = (element: HTMLDivElement | null) => {
    setViewport(element);

    if (!element) return;

    setListWidth(element.clientWidth);

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setListWidth(entry.contentRect.width);
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
      setViewport(null);
    };
  };

  return { scrollElement, setScrollElement, listWidth };
};

const useLootRows = (
  pages: LootPageResponseDto[] | undefined,
  listWidth: number,
) => {
  const { viewMode } = useViewMode(
    LOOTS_VIEW_MODE_KEY,
    "grid",
    RESULTS_TABLE_MEDIA_QUERY,
  );

  const columns = viewMode === "grid" ? GRID_COLUMNS : 1;
  const rowHeight = lootRowHeight(listWidth / columns);
  const allLoots = pages?.flatMap((page) => page.items) ?? EMPTY_LOOTS;
  const rows = chunk(allLoots, columns);

  const getItemKey = (index: number) =>
    `${rowHeight}:${rows[index]?.map((loot) => loot.id).join(":")}`;

  return { viewMode, columns, rowHeight, allLoots, rows, getItemKey };
};

export const useLiveLootList = () => {
  "use no memo";

  const { t } = useTranslation();
  const themedKey = useThemedKey();
  const { arrivalLimit } = useThemeReactions();
  const guildId = useGuildId();
  const { world } = useGuildWorld();
  const { socket, connected } = useGateway();
  const queryClient = useQueryClient();
  const { data: guilds } = useGetCurrentUserAccessibleGuilds();
  const { filters, hasActiveFilters, clearFilters } = useLootsFilters();

  const reconciliationRef = useRef<ReturnType<
    typeof createLootListReconciliation
  > | null>(null);

  const pendingReconciliationRef = useRef(false);

  const { scrollElement, setScrollElement, listWidth } = useLootViewport();

  const currentGuildId = getCurrentGuildId(guilds, guildId);
  const lootQueryParams = getLootQueryParams(filters, world);

  const lootListQuery = lootListInfiniteQueryOptions(
    guildId ?? "",
    lootQueryParams,
  );

  const { queryKey } = lootListQuery;

  const queryIdentity = hashKey(queryKey);

  useResetScrollTop({
    getScrollElement: () => scrollElement,
    resetKey: queryIdentity,
  });

  const {
    data: loots,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetching,
    isFetchingNextPage,
    isPlaceholderData,
    refetch,
  } = useInfiniteQuery({
    ...lootListQuery,
    enabled: !!guildId,
  });

  const scrollsDocument = usePageScrollsDocument();

  const scrolledToTop = () =>
    (getPageScroller(scrollElement, scrollsDocument)?.getScrollTop() ?? 0) < 1;

  const isScrolledToTop = useEffectEvent(scrolledToTop);

  const [pending, setPending] = useState<{
    organizationId?: string;
    loots: readonly Loot[];
  }>({ loots: EMPTY_LOOTS });

  const pendingLoots =
    pending.organizationId === currentGuildId ? pending.loots : EMPTY_LOOTS;

  const canPlaceLoots = () => {
    const state = queryClient.getQueryState<LootsInfiniteData>(queryKey);

    return (
      state?.fetchStatus === "idle" &&
      hasFetchedPage(state.data) &&
      scrolledToTop()
    );
  };

  const [arrivedLootIds, setArrivedLootIds] = useState(EMPTY_LOOT_IDS);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- timer that clears the arrival highlight
  useEffect(() => {
    if (arrivedLootIds.size === 0) return;

    const timeout = setTimeout(
      () => setArrivedLootIds(EMPTY_LOOT_IDS),
      ARRIVAL_HIGHLIGHT_MS,
    );

    return () => clearTimeout(timeout);
  }, [arrivedLootIds]);

  const placeLoots = (placed: readonly Loot[]) => {
    if (!guildId) return;

    const listedIds = new Set(
      queryClient
        .getQueryData<LootsInfiniteData>(queryKey)
        ?.pages.flatMap((page) => page.items.map((loot) => loot.id)),
    );

    if (applyLootSnapshots(queryClient, guildId, placed))
      reconciliationRef.current?.markDirty();

    if (!arrivalLimit) return;

    const arrived = queryClient
      .getQueryData<LootsInfiniteData>(queryKey)
      ?.pages.flatMap((page) => page.items)
      .filter((loot) => !listedIds.has(loot.id))
      .map((loot) => loot.id);

    if (arrived?.length)
      setArrivedLootIds(
        (current) =>
          new Set(
            arrivalLimit === Infinity
              ? [...current, ...arrived]
              : [...arrived, ...current].slice(0, arrivalLimit),
          ),
      );
  };

  const handleLootShareUpdate = useEffectEvent(
    (payload: GuildLootShareUpdatedEventV2) => {
      if (!guildId || payload.guildId !== currentGuildId) return;
      const lootId = payload.lootId;
      const lootShare = lootShareFromEvent(payload.lootShare);
      patchLoot(queryClient, guildId, lootId, { lootShare });
      setPending((current) => ({
        ...current,
        loots: current.loots.map((loot) =>
          loot.id === lootId ? { ...loot, lootShare } : loot,
        ),
      }));
    },
  );

  const handleLootSnapshot = useEffectEvent((payload: LootSnapshotEvent) => {
    if (payload.guildId !== currentGuildId) return;

    if (!payload.loot) {
      reconciliationRef.current?.markDirty();

      return;
    }

    const loot = lootFromSnapshot(payload.loot);

    if (pendingLoots.length === 0 && canPlaceLoots()) {
      placeLoots([loot]);

      return;
    }

    setPending((current) => ({
      organizationId: payload.guildId,
      loots: [
        ...(current.organizationId === payload.guildId
          ? current.loots.filter((entry) => entry.id !== loot.id)
          : []),
        loot,
      ],
    }));
  });

  const clearRestrictedLoots = useEffectEvent(
    (organizationIds?: readonly string[]) => {
      const routes = organizationIds?.flatMap((id) => {
        const organization = guilds?.find((entry) => entry.id === id);
        const aliases = [id];

        if (organization?.vanityUrl) aliases.push(organization.vanityUrl);

        if (id === currentGuildId && guildId) aliases.push(guildId);

        return aliases;
      });

      const { organizationId } = pending;

      if (
        !organizationIds ||
        (organizationId && organizationIds.includes(organizationId))
      )
        setPending({ loots: EMPTY_LOOTS });

      return clearLootPolicyData(queryClient, routes);
    },
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listeners and reconciliation for the live loot list
  useEffect(() => {
    if (!guildId) return;

    const reconciliation = createLootListReconciliation({
      canRefresh: () =>
        connected &&
        document.visibilityState === "visible" &&
        isScrolledToTop(),
      refresh: () => reconcileActiveLootLists(queryClient, guildId),
    });

    reconciliationRef.current = reconciliation;

    if (pendingReconciliationRef.current) reconciliation.markDirty();

    const onLootCreate = (payload: GuildLootCreatedEventV2) => {
      if (payload.guildId === currentGuildId) reconciliation.markDirty();
    };

    const onLootShareUpdate = (payload: GuildLootShareUpdatedEventV2) => {
      handleLootShareUpdate(payload);
    };

    const onLootSnapshot = (payload: LootSnapshotEvent) => {
      handleLootSnapshot(payload);
    };

    const restrictedOrganizations = (changes: readonly AccessPolicyChange[]) =>
      changes.flatMap((change) =>
        change.restricted && change.areas.includes("loots")
          ? [change.organizationId]
          : [],
      );

    const revalidateAccess = (organizationIds?: readonly string[]) => {
      if (organizationIds?.length === 0) {
        reconciliation.markDirty();

        return;
      }

      void clearRestrictedLoots(organizationIds).then(() => {
        if (
          organizationIds === undefined ||
          (currentGuildId && organizationIds.includes(currentGuildId))
        )
          reconciliation.markDirty();
      });
    };

    const onPermissions = (payload: GatewayAccessUpdate) => {
      revalidateAccess(
        payload.accessPolicyChanges
          ? restrictedOrganizations(payload.accessPolicyChanges)
          : undefined,
      );
    };

    const onJoin = (payload: GatewayJoin) => {
      const restricted = restrictedOrganizations(payload.accessPolicyChanges);

      if (
        guilds &&
        currentGuildId &&
        !payload.guildIds.includes(currentGuildId)
      ) {
        restricted.push(currentGuildId);
      }

      if (restricted.length > 0 || payload.recover)
        revalidateAccess(restricted);
    };

    const resume = () => reconciliation.resume();
    socket.on("join", onJoin);
    socket.on("access.updated", onPermissions);
    socket.on("loot.created", onLootCreate);
    socket.on("loot.share-updated", onLootShareUpdate);
    socket.on("loot.snapshot", onLootSnapshot);
    document.addEventListener("visibilitychange", resume);

    return () => {
      pendingReconciliationRef.current = reconciliation.isDirty();
      reconciliation.dispose();
      reconciliationRef.current = null;
      socket.off("join", onJoin);
      socket.off("access.updated", onPermissions);
      socket.off("loot.created", onLootCreate);
      socket.off("loot.share-updated", onLootShareUpdate);
      socket.off("loot.snapshot", onLootSnapshot);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [
    connected,
    currentGuildId,
    guilds,
    guildId,
    queryClient,
    socket,
    world,
    queryIdentity,
  ]);

  const listRef = useRef<HTMLDivElement>(null);

  const { viewMode, columns, rowHeight, allLoots, rows, getItemKey } =
    useLootRows(loots?.pages, listWidth);

  const virtualizer = usePageVirtualizer<HTMLDivElement>({
    count: rows.length,
    scrollElement,
    listRef,
    getItemKey,
    estimateSize: () => rowHeight,
    overscan: columns === 1 ? 5 : 3,
  });

  const virtualItems = virtualizer.getVirtualItems();

  useVirtualInfiniteScroll({
    enabled: !isError && !isPlaceholderData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage: isFetching,
    itemCount: rows.length,
    virtualItems,
  });

  const placePendingLoots = () => {
    if (pendingLoots.length === 0 || !canPlaceLoots()) return;
    placeLoots(pendingLoots);
    setPending({ loots: EMPTY_LOOTS });
  };

  const handleListChange = useEffectEvent(placePendingLoots);
  const hasPendingLoots = pendingLoots.length > 0;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scroll listener and query cache subscription that re-place the live list
  useEffect(() => {
    if (!hasPendingLoots) return;

    const target = getPageScroller(scrollElement, scrollsDocument)?.eventTarget;
    let placementFrame = 0;

    const schedulePlacement = () => {
      cancelAnimationFrame(placementFrame);
      placementFrame = requestAnimationFrame(() => handleListChange());
    };

    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (
        event.type === "updated" &&
        event.query.queryHash === queryIdentity &&
        (event.action.type === "error" ||
          (event.action.type === "success" && !event.action.manual))
      )
        handleListChange();
    });

    schedulePlacement();
    target?.addEventListener("scroll", schedulePlacement, { passive: true });

    return () => {
      cancelAnimationFrame(placementFrame);
      unsubscribe();
      target?.removeEventListener("scroll", schedulePlacement);
    };
  }, [
    hasPendingLoots,
    queryClient,
    queryIdentity,
    scrollElement,
    scrollsDocument,
  ]);

  const resumeReconciliation = () => reconciliationRef.current?.resume();

  useDocumentScrollListener(resumeReconciliation);

  const newLootCount = pendingLoots.filter(
    (loot) =>
      !allLoots.some((entry) => entry.id === loot.id) &&
      lootMatchesListParams(loot, lootQueryParams) !== false,
  ).length;

  const showNewLoots = () => {
    if (scrolledToTop()) {
      placePendingLoots();

      return;
    }

    getPageScroller(scrollElement, scrollsDocument)?.scrollTo({ top: 0 });
  };

  const hasLoots = hasInitialLoots(loots);

  const isRefreshing = isPlaceholderData && isFetching && !isFetchingNextPage;

  const isFailed = isError && !hasLoots;

  const isEmpty =
    !isError && !isPlaceholderData && hasFetchedPage(loots) && !hasLoots;

  const isPending = !isFailed && !hasLoots && !isEmpty;

  const retry = () => {
    void (hasLoots && hasNextPage ? fetchNextPage() : refetch());
  };

  return {
    queryIdentity,
    setScrollElement,
    listRef,
    isEmpty,
    isError,
    isFailed,
    isPending,
    isRefreshing,
    retry,
    viewMode,
    columns,
    rows,
    rowHeight,
    hasNextPage,
    t,
    themedKey,
    resumeReconciliation,
    newLootCount,
    showNewLoots,
    virtualizer,
    virtualItems,
    allLoots,
    arrivedLootIds,
    world,
    hasActiveFilters,
    clearFilters,
  };
};

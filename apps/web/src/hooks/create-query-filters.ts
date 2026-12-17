import {
  type SearchParams,
  useSearchParamsState,
} from "@/lib/router/search-params";

export const createQueryFilters = <State extends object, Search>(
  params: SearchParams<State, Search>,
) => {
  return () => {
    const [filters, setFilters] = useSearchParamsState(params, {
      history: "push",
    });

    const hasActiveFilters = Object.values(filters).some((value) => {
      if (Array.isArray(value)) return value.length > 0;

      if (value === "") return false;

      return value !== null && value !== undefined;
    });

    const clearFilters = () => {
      setFilters(null);
    };

    return {
      filters,
      setFilters,
      hasActiveFilters,
      clearFilters,
    };
  };
};

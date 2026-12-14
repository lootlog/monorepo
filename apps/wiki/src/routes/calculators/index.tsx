import { createFileRoute, redirect } from "@tanstack/react-router";
import {
  DEFAULT_CALCULATOR,
  validateCalculatorSearch,
} from "@/components/calculators/calculator-list";

export const Route = createFileRoute("/calculators/")({
  validateSearch: validateCalculatorSearch,
  beforeLoad: ({ search: { calculator, ...prefill } }) => {
    throw redirect({
      to: "/calculators/$calculator",
      params: { calculator: calculator ?? DEFAULT_CALCULATOR },
      search: prefill,
      replace: true,
    });
  },
});

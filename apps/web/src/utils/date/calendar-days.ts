const DAY_MS = 86_400_000;

export const startOfDay = (value: Date | string | number) => {
  const date = new Date(value);

  date.setHours(0, 0, 0, 0);

  return date;
};

export const addDays = (value: Date | string | number, days: number) => {
  const date = new Date(value);

  date.setDate(date.getDate() + days);

  return date;
};

export const startOfWeek = (value: Date | string | number) => {
  const day = startOfDay(value);

  return addDays(day, -((day.getDay() + 6) % 7));
};

export const differenceInCalendarDays = (
  later: Date | string | number,
  earlier: Date | string | number,
) =>
  Math.round(
    (startOfDay(later).getTime() - startOfDay(earlier).getTime()) / DAY_MS,
  );

export const isSameDay = (
  left: Date | string | number,
  right: Date | string | number,
) => startOfDay(left).getTime() === startOfDay(right).getTime();

export const isSameWeek = (
  left: Date | string | number,
  right: Date | string | number,
) => startOfWeek(left).getTime() === startOfWeek(right).getTime();

export const APP_TIME_ZONE = "America/Sao_Paulo";

type AppDatePart = "year" | "month" | "day" | "hour" | "minute";

type AppDateParts = Record<AppDatePart, string>;

export type AppClockSnapshot = {
  dateIso: string;
  minutesOfDay: number;
};

function getAppDateParts(date = new Date(), includeTime = false): AppDateParts {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(includeTime
      ? {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          hourCycle: "h23" as const,
        }
      : {}),
  });

  const values = formatter
    .formatToParts(date)
    .filter((part) => part.type !== "literal")
    .reduce<Partial<AppDateParts>>((accumulator, part) => {
      accumulator[part.type as AppDatePart] = part.value;
      return accumulator;
    }, {});

  return {
    year: values.year ?? "1970",
    month: values.month ?? "01",
    day: values.day ?? "01",
    hour: values.hour ?? "00",
    minute: values.minute ?? "00",
  };
}

export function getTodayIsoDate(date = new Date()) {
  const { year, month, day } = getAppDateParts(date);
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthKey(date = new Date()) {
  const { year, month } = getAppDateParts(date);
  return `${year}-${month}`;
}

export function getCurrentYear(date = new Date()) {
  return Number(getAppDateParts(date).year);
}

export function getAppClockSnapshot(date = new Date()): AppClockSnapshot {
  const { year, month, day, hour, minute } = getAppDateParts(date, true);
  return {
    dateIso: `${year}-${month}-${day}`,
    minutesOfDay: Number(hour) * 60 + Number(minute),
  };
}

export function formatInAppTimeZone(
  value: Date | string,
  options: Intl.DateTimeFormatOptions,
  locale = "pt-BR",
) {
  const date = value instanceof Date ? value : new Date(value);

  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: APP_TIME_ZONE,
  }).format(date);
}

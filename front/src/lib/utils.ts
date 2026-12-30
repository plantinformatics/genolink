import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const formatNumber = (value: number) => value.toLocaleString("en-AU");

export const plural = (count: number, singular: string) =>
  `${formatNumber(count)} ${singular}${count === 1 ? "" : "s"}`;

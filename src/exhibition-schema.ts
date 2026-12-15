/** Storage and validation are independent of Workers so scheduled updates can be tested. */
export type Exhibition = {
  id: string;
  title: string;
  artist: string;
  venue: string;
  address: string;
  startDate: string;
  endDate: string;
  description: string;
  url: string;
  price?: string;
};

export type Edition = {
  month: string;
  updatedAt: string | null;
  checkedAt: string | null;
  exhibitions: Exhibition[];
  note?: string;
};

export const MAX_EDITION_BYTES = 256 * 1024;
export const MAX_EXHIBITIONS = 64;

class ValidationError extends Error {}

function invalid(message: string): never {
  throw new ValidationError(message);
}

function record(value: unknown, name: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return invalid(`${name} 必须是对象。`);
  }
  return value as Record<string, unknown>;
}

function knownKeys(value: Record<string, unknown>, allowed: readonly string[], name: string) {
  if (Object.keys(value).some((key) => !allowed.includes(key))) {
    invalid(`${name} 包含不支持的字段。`);
  }
}

function text(value: unknown, name: string, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    return invalid(`${name} 必须是 1 至 ${max} 个字符的文字。`);
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    return invalid(`${name} 包含不支持的控制字符。`);
  }
  return value.trim();
}

export function isValidMonth(value: unknown): value is string {
  return typeof value === "string" && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isValidCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const lengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= lengths[month - 1];
}

function timestamp(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length > 35) return invalid(`${name} 必须是 ISO 时间戳。`);
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match || !isValidCalendarDate(match[1]) || Number(match[2]) > 23 || Number(match[3]) > 59 || Number(match[4]) > 59) {
    return invalid(`${name} 必须是有效的 ISO 时间戳。`);
  }
  if (match[5] !== "Z") {
    const [hours, minutes] = match[5].slice(1).split(":").map(Number);
    if (hours > 14 || minutes > 59 || (hours === 14 && minutes !== 0)) {
      return invalid(`${name} 的时区偏移无效。`);
    }
  }
  if (!Number.isFinite(Date.parse(value))) return invalid(`${name} 必须是有效的 ISO 时间戳。`);
  return value;
}

function sourceUrl(value: unknown): string {
  const result = text(value, "url", 2048);
  let url: URL;
  try {
    url = new URL(result);
  } catch {
    return invalid("url 必须是完整的 http 或 https 来源网址。");
  }
  if (!["https:", "http:"].includes(url.protocol) || !url.hostname || url.username || url.password) {
    return invalid("url 必须是不含账号密码的 http 或 https 来源网址。");
  }
  return result;
}

/** Incoming and stored editions share one schema; unknown fields are rejected. */
export function validateEdition(input: unknown): Edition {
  const value = record(input, "月刊");
  knownKeys(value, ["month", "updatedAt", "checkedAt", "exhibitions", "note"], "月刊");
  if (!isValidMonth(value.month)) return invalid("month 必须是有效的 YYYY-MM 月份。");
  const month = value.month;
  const updatedAt = timestamp(value.updatedAt, "updatedAt");
  if (!isValidCalendarDate(value.checkedAt)) {
    return invalid("checkedAt 必须是有效的 YYYY-MM-DD 核查日期。");
  }
  const checkedAt = value.checkedAt;
  if (!Array.isArray(value.exhibitions) || value.exhibitions.length > MAX_EXHIBITIONS) {
    return invalid(`exhibitions 必须是最多 ${MAX_EXHIBITIONS} 项的数组。`);
  }
  const seen = new Set<string>();
  const exhibitions = value.exhibitions.map((inputItem): Exhibition => {
    const item = record(inputItem, "展览");
    knownKeys(item, ["id", "title", "artist", "venue", "address", "startDate", "endDate", "description", "url", "price"], "展览");
    const id = text(item.id, "id", 80);
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id)) return invalid("id 只能使用英文字母、数字、下划线和短横线。");
    if (seen.has(id)) return invalid("每个展览的 id 必须唯一。");
    seen.add(id);
    if (!isValidCalendarDate(item.startDate) || !isValidCalendarDate(item.endDate)) {
      return invalid("展览日期必须是有效的 YYYY-MM-DD 日历日期。");
    }
    if (item.startDate > item.endDate) return invalid("展览开始日期不能晚于结束日期。");
    if (item.startDate.slice(0, 7) > month || item.endDate.slice(0, 7) < month) {
      return invalid("展览日期必须与月刊月份存在交集。");
    }
    return {
      id,
      title: text(item.title, "title", 160),
      artist: text(item.artist, "artist", 160),
      venue: text(item.venue, "venue", 160),
      address: text(item.address, "address", 320),
      startDate: item.startDate,
      endDate: item.endDate,
      description: text(item.description, "description", 2000),
      url: sourceUrl(item.url),
      ...(item.price === undefined ? {} : { price: text(item.price, "price", 120) }),
    };
  });
  return {
    month,
    updatedAt,
    checkedAt,
    exhibitions,
    ...(value.note === undefined ? {} : { note: text(value.note, "note", 1500) }),
  };
}


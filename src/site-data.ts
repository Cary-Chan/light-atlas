import { isValidMonth, validateEdition, type Edition } from './exhibition-schema';

export function assetUrl(path: string, base = import.meta.env.BASE_URL): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  return `${base}${path.slice(1)}`;
}

export function editionDataUrl(month: string, base = import.meta.env.BASE_URL): string {
  if (!isValidMonth(month)) throw new Error('月份格式无效。');
  return `${base}data/exhibitions/${month}.json`;
}

export function unpublishedEdition(month: string): Edition {
  return { month, updatedAt: null, checkedAt: null, exhibitions: [], note: '这一月的已核实展讯尚未发布。请查看场馆官方渠道的最新公告。' };
}

export async function loadEdition(month: string, signal?: AbortSignal): Promise<Edition> {
  const response = await fetch(editionDataUrl(month), { signal, cache: 'no-cache' });
  if (response.status === 404) return unpublishedEdition(month);
  if (!response.ok) throw new Error('展讯暂时无法读取。');
  const edition = validateEdition(await response.json());
  if (edition.month !== month) throw new Error('展讯文件月份与请求不一致。');
  return edition;
}

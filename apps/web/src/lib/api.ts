import type { ICity, IPublicProduct } from '@rentease/shared';

const DEFAULT_API_BASE = 'http://localhost:5000/api/v1';

export function normalizeApiBase(configuredApiBase: string | undefined): string {
  const value = configuredApiBase?.trim() || DEFAULT_API_BASE;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('NEXT_PUBLIC_API_URL must be an absolute HTTP or HTTPS URL.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('NEXT_PUBLIC_API_URL must be an absolute HTTP or HTTPS URL.');
  }

  const basePath = url.pathname
    .replace(/\/+/g, '/')
    .replace(/(?:\/api\/v1)+\/?$/i, '')
    .replace(/\/+$/, '');
  url.pathname = `${basePath}/api/v1`;
  url.search = '';
  url.hash = '';

  return url.toString().replace(/\/$/, '');
}

export const API_BASE = normalizeApiBase(process.env.NEXT_PUBLIC_API_URL);

function getApiUrl(path: string): string {
  const trimmedPath = path.trim();
  const suffixIndex = trimmedPath.search(/[?#]/);
  const pathname = suffixIndex < 0 ? trimmedPath : trimmedPath.slice(0, suffixIndex);
  const suffix = suffixIndex < 0 ? '' : trimmedPath.slice(suffixIndex);
  const endpointPath = pathname
    .replace(/^\/+/, '')
    .replace(/^(?:api\/v1\/?)+/i, '')
    .replace(/\/+/g, '/');

  return endpointPath ? `${API_BASE}/${endpointPath}${suffix}` : `${API_BASE}${suffix}`;
}

export async function fetchApi(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(getApiUrl(path), init);
  } catch (error: unknown) {
    if (error instanceof TypeError) {
      throw new Error(
        `Cannot reach the RentEase API at ${API_BASE}. Check that the API is running, MongoDB is connected, and CORS_ORIGIN allows this web app's origin.`
      );
    }

    throw error;
  }
}

export interface CatalogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CatalogResult {
  products: IPublicProduct[];
  pagination: CatalogPagination;
}

const EMPTY_CATALOG: CatalogResult = {
  products: [],
  pagination: { page: 1, limit: 0, total: 0, totalPages: 0 },
};

export interface CatalogFetchResult {
  catalog: CatalogResult;
  error: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCatalogResponse(value: unknown): value is { success: true; data: CatalogResult } {
  if (!isRecord(value) || value.success !== true || !isRecord(value.data)) return false;
  const { products, pagination } = value.data;
  if (!Array.isArray(products) || !isRecord(pagination)) return false;

  return (['page', 'limit', 'total', 'totalPages'] as const).every(
    (key) => typeof pagination[key] === 'number' && Number.isFinite(pagination[key])
  );
}

/**
 * Thin server-side reader for the public RentEase API.
 *
 * Availability and pricing are real-time, so nothing here is cached. A network
 * or validation failure degrades to an empty result instead of throwing, which
 * keeps the catalog renderable even when the API is unreachable.
 */
async function fetchApiData<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(getApiUrl(path), { cache: 'no-store' });
    if (!res.ok) return null;
    const payload = (await res.json()) as { success: boolean; data: T };
    return payload.success ? payload.data : null;
  } catch {
    return null;
  }
}

export async function fetchCatalogWithStatus(queryString: string): Promise<CatalogFetchResult> {
  const suffix = queryString ? `?${queryString}` : '';
  try {
    const response = await fetch(getApiUrl(`/catalog${suffix}`), { cache: 'no-store' });
    if (!response.ok) {
      return {
        catalog: EMPTY_CATALOG,
        error: `The catalogue service returned HTTP ${response.status}.`,
      };
    }

    const payload: unknown = await response.json();
    if (!isCatalogResponse(payload)) {
      return {
        catalog: EMPTY_CATALOG,
        error: 'The catalogue service returned an unexpected response.',
      };
    }

    return { catalog: payload.data, error: null };
  } catch (error: unknown) {
    return {
      catalog: EMPTY_CATALOG,
      error:
        error instanceof TypeError
          ? 'Could not reach the catalogue service. Please try again later.'
          : 'Could not read the catalogue response. Please try again later.',
    };
  }
}

export async function fetchCatalog(queryString: string): Promise<CatalogResult> {
  return (await fetchCatalogWithStatus(queryString)).catalog;
}

export async function fetchProduct(id: string): Promise<IPublicProduct | null> {
  const data = await fetchApiData<{ product: IPublicProduct }>(
    `/products/${encodeURIComponent(id)}`
  );
  return data?.product ?? null;
}

export async function fetchCities(): Promise<ICity[]> {
  const data = await fetchApiData<{ cities: ICity[] }>('/cities');
  return data?.cities ?? [];
}

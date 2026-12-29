import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminConfigManager } from '~core/config/config.class';
import { type AdminConfig, ToastType } from '~core/config/config.types';
import { fetchWithLogout } from './fetch-with-logout.ts';

describe('fetchWithLogout', () => {
	const fetchMock = vi.fn();

	beforeEach(() => {
		fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
		vi.stubGlobal('fetch', fetchMock);
	});

	afterEach(() => {
		fetchMock.mockReset();
		vi.unstubAllGlobals();
	});

	function getRequestInit(): RequestInit {
		return fetchMock.mock.calls[0][1] as RequestInit;
	}

	it('does not send a Content-Type header on a GET without body, to avoid a CORS preflight', async () => {
		await fetchWithLogout('https://proxy.example/admin/navigations/items');

		const requestInit = getRequestInit();
		expect(requestInit.method).toEqual('GET');
		expect(requestInit.headers).toBeUndefined();
		expect(requestInit.credentials).toEqual('include');
	});

	it('sends a json Content-Type header when there is a body', async () => {
		await fetchWithLogout('https://proxy.example/admin/content-pages', {
			method: 'POST',
			body: JSON.stringify({ title: 'test' }),
		});

		expect(getRequestInit().headers).toEqual({ 'Content-Type': 'application/json' });
	});

	it('uses the headers passed by the caller instead of the default headers', async () => {
		await fetchWithLogout('https://proxy.example/admin/content-pages', {
			method: 'POST',
			headers: {},
			body: new FormData(),
		});

		expect(getRequestInit().headers).toEqual({});
	});
});

describe('fetchWithLogout timeout toast', () => {
	const fetchMock = vi.fn();
	const showToastMock = vi.fn();
	const url = 'https://proxy.example/admin/users';
	let now = new Date('2026-12-29T12:00:00Z').getTime();

	beforeEach(() => {
		// Every test starts a minute later, so the toast of the previous test doesn't suppress the next one
		now += 60 * 1000;
		vi.useFakeTimers({ now });
		vi.stubGlobal('fetch', fetchMock);
		AdminConfigManager.setConfig({
			services: {
				toastService: { showToast: showToastMock },
				i18n: { tText: (key: string) => key },
			},
		} as unknown as AdminConfig);
	});

	afterEach(() => {
		fetchMock.mockReset();
		showToastMock.mockReset();
		vi.useRealTimers();
		vi.unstubAllGlobals();
		AdminConfigManager.setConfig(undefined as unknown as AdminConfig);
	});

	const respondWithStatus = (status: number) =>
		fetchMock.mockImplementation(async () => new Response('{}', { status }));

	it('shows an error toast and still throws when the request timed out', async () => {
		respondWithStatus(504);

		await expect(fetchWithLogout(url)).rejects.toMatchObject({
			additionalInfo: { statusCode: 504 },
		});

		expect(showToastMock).toHaveBeenCalledTimes(1);
		expect(showToastMock.mock.calls[0][0].type).toEqual(ToastType.ERROR);
	});

	it('shows one toast when multiple requests time out around the same time', async () => {
		respondWithStatus(504);

		await Promise.allSettled([fetchWithLogout(url), fetchWithLogout(`${url}/count`)]);
		expect(showToastMock).toHaveBeenCalledTimes(1);

		vi.advanceTimersByTime(5000);
		await Promise.allSettled([fetchWithLogout(url)]);
		expect(showToastMock).toHaveBeenCalledTimes(2);
	});

	it.each([200, 404, 500])('does not show a toast for status %s', async (status) => {
		respondWithStatus(status);

		await Promise.allSettled([fetchWithLogout(url)]);

		expect(showToastMock).not.toHaveBeenCalled();
	});

	it('still throws the original error when the admin-core config is not set', async () => {
		respondWithStatus(504);
		AdminConfigManager.setConfig(undefined as unknown as AdminConfig);

		await expect(fetchWithLogout(url)).rejects.toMatchObject({
			additionalInfo: { statusCode: 504 },
		});
		expect(showToastMock).not.toHaveBeenCalled();
	});
});

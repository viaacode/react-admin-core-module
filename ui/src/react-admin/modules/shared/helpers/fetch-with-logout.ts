import { AdminConfigManager } from '~core/config/config.class';
import { ToastType } from '~core/config/config.types';
import { isServerSideRendering } from '~shared/helpers/routing/is-server-side-rendering.ts';
import { showToast } from '~shared/helpers/show-toast';
import { tText } from '~shared/helpers/translation-functions';
import { CustomError } from './custom-error';

const AVO_LAST_RELOAD_BECAUSE_UNAUTH = 'AVO_LAST_RELOAD_BECAUSE_UNAUTH';

export const HTTP_STATUS_GATEWAY_TIMEOUT = 504;
const MIN_MS_BETWEEN_TIMEOUT_TOASTS = 5000;
let lastTimeoutToastAt: number | null = null;

type FetchOptions = Omit<RequestInit, 'method'> & {
	method: 'GET' | 'POST' | 'DELETE' | 'PUT' | 'PATCH';
};

/**
 * Tries to get something from the proxy, if the response is 401, then the user is logged out and redirected to the login screen
 * @param url
 * @param options
 */
export async function fetchWithLogout(
	url: RequestInfo,
	options?: Partial<FetchOptions & { forceLogout: boolean }>
): Promise<Response> {
	const { forceLogout, ...fetchOptions } = options || { forceLogout: true };
	const response = await fetch(url, {
		method: 'GET',
		// Only send a Content-Type when there is a body.
		// "Content-Type: application/json" makes every cross-origin GET a non-simple request, which costs a CORS preflight (OPTIONS) request
		...(fetchOptions.body
			? {
					headers: {
						'Content-Type': 'application/json',
					},
				}
			: {}),
		credentials: 'include',
		...fetchOptions,
	});
	if (response.status === 401 && (forceLogout ?? true)) {
		// User is no longer logged in => force them to login again
		goToLoginBecauseOfUnauthorizedError();
	}
	if (response.status === HTTP_STATUS_GATEWAY_TIMEOUT) {
		showTimeoutToast();
	}
	if (response.status < 200 || response.status >= 400) {
		// biome-ignore lint/suspicious/noExplicitAny: todo
		let responseBody: any;
		try {
			responseBody = await response.json();
		} catch (_err) {
			try {
				responseBody = await response.text();
			} catch (_err) {
				responseBody = '';
			}
		}
		throw new CustomError('invalid status code', null, {
			url,
			fetchOptions: options,
			response,
			statusCode: response.status,
			responseBody,
		});
	}
	return response;
}

/**
 * Operator overloading to ensure typescript understands that the function can sometimes return ResponseType and sometimes ResponseType | null
 * Based on the options.throwOnNullResponse parameter
 * @param url
 * @param options
 */
export async function fetchWithLogoutJson<ResponseType>(
	url: RequestInfo,
	options?: Partial<FetchOptions & { forceLogout: boolean; throwOnNullResponse: true }>
): Promise<ResponseType>;
export async function fetchWithLogoutJson<ResponseType>(
	url: RequestInfo,
	options?: Partial<FetchOptions & { forceLogout: boolean; throwOnNullResponse: false }>
): Promise<ResponseType | null>;
export async function fetchWithLogoutJson<ResponseType>(
	url: RequestInfo,
	options?: Partial<FetchOptions & { forceLogout: boolean }>
): Promise<ResponseType | null>;
export async function fetchWithLogoutJson<ResponseType>(
	url: RequestInfo,
	options?: Partial<FetchOptions & { forceLogout: boolean; throwOnNullResponse: boolean }>
): Promise<ResponseType | null> {
	const { throwOnNullResponse, ...fetchOptions } = options || {
		throwOnNullResponse: false,
	};
	const response = await fetchWithLogout(url, fetchOptions);

	const text = await response.text();
	if (text) {
		return JSON.parse(text);
	}
	if (throwOnNullResponse) {
		throw new CustomError('Response from the server was null', null, {
			code: 'RESPONSE_IS_NULL',
			text,
			url,
			options,
		});
	}
	return null; // only in case throwOnNullResponse is false/undefined will this  return null
}

/**
 * Let the user know that the request took too long
 * Pages often send multiple requests at once, so only show one toast when they all time out around the same time
 */
function showTimeoutToast() {
	if (isServerSideRendering() || !AdminConfigManager.isConfigSet()) {
		return;
	}
	if (
		lastTimeoutToastAt !== null &&
		Date.now() - lastTimeoutToastAt < MIN_MS_BETWEEN_TIMEOUT_TOASTS
	) {
		return;
	}
	lastTimeoutToastAt = Date.now();
	showToast({
		title: tText('modules/shared/helpers/fetch-with-logout___dit-duurde-te-lang'),
		description: tText(
			'modules/shared/helpers/fetch-with-logout___de-server-deed-er-te-lang-over-om-te-antwoorden-probeer-het-later-opnieuw-of-gebruik-een-specifiekere-zoekopdracht'
		),
		type: ToastType.ERROR,
	});
}

export function goToLoginBecauseOfUnauthorizedError() {
	if (isServerSideRendering()) {
		return;
	}
	const lastReloadDate: string | null = localStorage?.getItem(AVO_LAST_RELOAD_BECAUSE_UNAUTH);
	if (!lastReloadDate || new Date(lastReloadDate).getTime() < Date.now() - 5 * 60 * 1000) {
		if (localStorage) {
			localStorage.setItem(AVO_LAST_RELOAD_BECAUSE_UNAUTH, new Date().toISOString());
		}
		window.location.reload();
	}
}

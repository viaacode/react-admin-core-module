import { HTTP_STATUS_GATEWAY_TIMEOUT } from './fetch-with-logout';

/**
 * Check if a request failed because it took too long, also when the original error is wrapped in other errors
 * fetchWithLogout already shows a toast for these errors
 */
// biome-ignore lint/suspicious/noExplicitAny: error can be any type
export function isTimeoutError(error: any): boolean {
	if (!error) {
		return false;
	}
	return (
		error.additionalInfo?.statusCode === HTTP_STATUS_GATEWAY_TIMEOUT ||
		isTimeoutError(error.innerException)
	);
}

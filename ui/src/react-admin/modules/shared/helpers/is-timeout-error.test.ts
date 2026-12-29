import { describe, expect, it } from 'vitest';
import { CustomError } from './custom-error';
import { isTimeoutError } from './is-timeout-error';

describe('isTimeoutError', () => {
	const timeoutError = new CustomError('invalid status code', null, { statusCode: 504 });

	it('recognizes a timeout', () => {
		expect(isTimeoutError(timeoutError)).toEqual(true);
	});

	it('recognizes a timeout that is wrapped in other errors', () => {
		const wrappedError = new CustomError('outer', new CustomError('inner', timeoutError));
		expect(isTimeoutError(wrappedError)).toEqual(true);
	});

	it.each([
		null,
		undefined,
		new Error('Failed to fetch'),
		new CustomError('invalid status code', null, { statusCode: 500 }),
	])('does not see other errors as a timeout: %s', (error) => {
		expect(isTimeoutError(error)).toEqual(false);
	});
});

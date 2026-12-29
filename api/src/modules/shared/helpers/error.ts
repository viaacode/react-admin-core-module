import { randomUUID as uuid } from 'node:crypto';
import util from 'node:util';

import { HttpStatus } from '@nestjs/common';

import { omitByDeep } from './omit-by-deep';

/**
 * Get the http status for an error that wraps another error
 * Timeouts keep their 504 status, so the client can tell them apart from other errors. All other errors become a 500
 */
// biome-ignore lint/suspicious/noExplicitAny: error can be any type
export function getHttpStatusForWrappedError(innerException: any): number {
	const innerStatus = innerException?.statusCode ?? innerException?.status;
	return innerStatus === HttpStatus.GATEWAY_TIMEOUT
		? HttpStatus.GATEWAY_TIMEOUT
		: HttpStatus.INTERNAL_SERVER_ERROR;
}

export class CustomError {
	public message: string;
	// biome-ignore lint/suspicious/noExplicitAny: todo
	public innerException: any | null;
	// biome-ignore lint/suspicious/noExplicitAny: todo
	public additionalInfo: any | null;
	public identifier: string = uuid();
	public name = 'Error';
	public stack: string;
	public statusCode = 500;
	public timestamp: string = new Date().toISOString();

	constructor(
		message = 'Something went wrong',
		// biome-ignore lint/suspicious/noExplicitAny: todo
		innerException: any = null,
		// biome-ignore lint/suspicious/noExplicitAny: todo
		additionalInfo: any = null,
		httpStatusCode: number = getHttpStatusForWrappedError(innerException)
	) {
		this.message = message;
		this.innerException = innerException;
		this.additionalInfo = additionalInfo;
		this.statusCode = httpStatusCode;
		Error.captureStackTrace(this, this.constructor);

		if (innerException && typeof innerException.stack === 'string') {
			this.stack = innerException.stack;
		} else {
			this.stack = new Error().stack || '';
		}
		if (innerException && !(innerException instanceof CustomError)) {
			this.innerException = {
				// biome-ignore lint/suspicious/noExplicitAny: todo
				message: (innerException as any).message,
				// biome-ignore lint/suspicious/noExplicitAny: todo
				stack: (innerException as any).stack,
			};
		}
	}

	public toString(): string {
		const singleLineLogging = process.env.SINGLE_LINE_LOGGING === 'true';
		return util.inspect(
			omitByDeep(this, (key) => key === 'request'),
			{
				showHidden: false,
				depth: 20,
				colors: !singleLineLogging,
				compact: singleLineLogging,
			}
		);
	}
}

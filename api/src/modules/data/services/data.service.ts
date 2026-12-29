import { randomUUID } from 'node:crypto';
import { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import got, { Got, Options, TimeoutError } from 'got';
import { ASTNode } from 'graphql/language/ast';
import { print } from 'graphql/language/printer';
import { isString } from 'lodash';

import { DuplicateKeyException } from '../../shared/exceptions/duplicate-key.exception';
import { CustomError } from '../../shared/helpers/error';
import { GraphQlResponse } from '../types';

const DEFAULT_GRAPHQL_TIMEOUT_MS = 30_000;

@Injectable()
export class DataService {
	private logger: Logger = new Logger(DataService.name, { timestamp: true });
	private gotInstance: Got;

	constructor() {
		const dbConfig: Options = {
			prefixUrl: process.env.GRAPHQL_URL,
			headers: {
				'x-hasura-admin-secret': process.env.GRAPHQL_SECRET,
			},
			resolveBodyOnly: true,
			responseType: 'json',
			// Without a timeout, a slow or hanging graphql request keeps the incoming request open indefinitely
			timeout: {
				request: Number(process.env.GRAPHQL_TIMEOUT_MS) || DEFAULT_GRAPHQL_TIMEOUT_MS,
			},
			https: {
				// TODO remove once error in certificates has been fixed: https://meemoo.atlassian.net/browse/OPS-1835
				rejectUnauthorized: false,
			},
		};
		this.gotInstance = got.extend(dbConfig);
	}

	/**
	 * execute a (GraphQl) query
	 */
	public async execute<QueryType, QueryVariablesType = void>(
		// biome-ignore lint/suspicious/noExplicitAny: any query type
		query: string | TypedDocumentNode<any, any>,
		variables?: QueryVariablesType
	): Promise<QueryType> {
		try {
			const queryData = {
				query: typeof query === 'string' ? query : print(query as ASTNode),
				variables,
			};

			const id = randomUUID();
			if (process.env.GRAPHQL_LOG_QUERIES === 'true') {
				this.logger.log(
					`[ADMIN_CORE] ${id}, Executing graphql query: ${
						queryData.query
					}  ---  ${JSON.stringify(queryData.variables)}`
				);
			}
			const data = await this.gotInstance.post<GraphQlResponse>({
				json: queryData,
				resolveBodyOnly: true, // this is duplicate but fixes a typing error
			});
			if (process.env.GRAPHQL_LOG_QUERIES === 'true') {
				this.logger.log(`[ADMIN_CORE] ${id}, Response from graphql query: ${JSON.stringify(data)}`);
			}
			if (data.errors) {
				const error = new CustomError(`GraphQl query failed`, null, {
					query: isString(query)
						? query
						: // biome-ignore lint/suspicious/noExplicitAny: any query type
							((query as TypedDocumentNode<any, any>)?.definitions?.[0] as any)?.name?.value,
					variables: JSON.stringify(variables, null, 2),
					graphqlErrors: JSON.stringify(data.errors, null, 2),
				});
				console.log(error);
				if (data.errors[0]?.extensions?.code === 'constraint-violation') {
					throw new DuplicateKeyException({
						message: data.errors[0].message,
						path: data.errors[0].extensions.path,
					});
				}
				throw error;
			}
			return data.data;
			// biome-ignore lint/suspicious/noExplicitAny: error can be any type
		} catch (err: any) {
			if (err instanceof DuplicateKeyException) {
				throw err;
			}

			const isTimeout = err instanceof TimeoutError;
			const error = new CustomError(
				isTimeout ? 'Database query timed out' : 'Failed to get data from database',
				err,
				{
					requestUrl: err?.request?.requestUrl,
					query: isString(query)
						? query
						: // biome-ignore lint/suspicious/noExplicitAny: any query type
							((query as TypedDocumentNode<any, any>)?.definitions?.[0] as any)?.name?.value,
					variables,
				},
				isTimeout ? HttpStatus.GATEWAY_TIMEOUT : undefined
			);
			throw error;
		}
	}
}

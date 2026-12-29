// biome-ignore-all lint/suspicious/noExplicitAny: any query
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { AvoCoreDatabaseType } from '@viaa/avo2-types';

import {
	GetIdpsDocument as GetIdpsDocumentAvo,
	type GetIdpsQuery as GetIdpsQueryAvo,
	type GetIdpsQueryVariables as GetIdpsQueryVariablesAvo,
	GetProfileIdsDocument as GetProfileIdsDocumentAvo,
	type GetProfileIdsQuery as GetProfileIdsQueryAvo,
	type GetProfileIdsQueryVariables as GetProfileIdsQueryVariablesAvo,
	GetProfileNamesDocument as GetProfileNamesDocumentAvo,
	type GetProfileNamesQuery as GetProfileNamesQueryAvo,
	type GetProfileNamesQueryVariables as GetProfileNamesQueryVariablesAvo,
	GetUsersCountDocument as GetUsersCountDocumentAvo,
	type GetUsersCountQuery as GetUsersCountQueryAvo,
	type GetUsersCountQueryVariables as GetUsersCountQueryVariablesAvo,
	GetUsersDocument as GetUsersDocumentAvo,
	type GetUsersQuery as GetUsersQueryAvo,
	type GetUsersQueryVariables as GetUsersQueryVariablesAvo,
	SearchProfileNamesDocument as SearchProfileNamesDocumentAvo,
	type SearchProfileNamesQuery as SearchProfileNamesQueryAvo,
	type SearchProfileNamesQueryVariables as SearchProfileNamesQueryVariablesAvo,
} from '../../shared/generated/graphql-db-types-avo';
import {
	GetIdpsDocument as GetIdpsDocumentHetArchief,
	type GetIdpsQuery as GetIdpsQueryHetArchief,
	type GetIdpsQueryVariables as GetIdpsQueryVariablesHetArchief,
	GetProfileIdsDocument as GetProfileIdsDocumentHetArchief,
	type GetProfileIdsQuery as GetProfileIdsQueryHetArchief,
	type GetProfileIdsQueryVariables as GetProfileIdsQueryVariablesHetArchief,
	GetProfileNamesDocument as GetProfileNamesDocumentHetArchief,
	type GetProfileNamesQuery as GetProfileNamesQueryHetArchief,
	type GetProfileNamesQueryVariables as GetProfileNamesQueryVariablesHetArchief,
	GetUsersCountDocument as GetUsersCountDocumentHetArchief,
	type GetUsersCountQuery as GetUsersCountQueryHetArchief,
	type GetUsersCountQueryVariables as GetUsersCountQueryVariablesHetArchief,
	GetUsersDocument as GetUsersDocumentHetArchief,
	type GetUsersQuery as GetUsersQueryHetArchief,
	type GetUsersQueryVariables as GetUsersQueryVariablesHetArchief,
	SearchProfileNamesDocument as SearchProfileNamesDocumentHetArchief,
	type SearchProfileNamesQuery as SearchProfileNamesQueryHetArchief,
	type SearchProfileNamesQueryVariables as SearchProfileNamesQueryVariablesHetArchief,
} from '../../shared/generated/graphql-db-types-hetarchief';

export type UserQueryTypes = {
	GetProfileNamesQueryAvo: GetProfileNamesQueryAvo;
	GetProfileNamesQueryHetArchief: GetProfileNamesQueryHetArchief;
	GetProfileNamesQuery: GetProfileNamesQueryAvo | GetProfileNamesQueryHetArchief;
	GetUsersQueryAvo: GetUsersQueryAvo;
	GetUsersQueryHetArchief: GetUsersQueryHetArchief;
	GetUsersQuery: GetUsersQueryAvo | GetUsersQueryHetArchief;
	GetUsersCountQueryAvo: GetUsersCountQueryAvo;
	GetUsersCountQueryHetArchief: GetUsersCountQueryHetArchief;
	GetUsersCountQuery: GetUsersCountQueryAvo | GetUsersCountQueryHetArchief;
	GetIdpsQueryAvo: GetIdpsQueryAvo;
	GetIdpsQueryHetArchief: GetIdpsQueryHetArchief;
	GetIdpsQuery: GetIdpsQueryAvo | GetIdpsQueryHetArchief;
	GetProfileIdsQueryAvo: GetProfileIdsQueryAvo;
	GetProfileIdsQueryHetArchief: GetProfileIdsQueryHetArchief;
	GetProfileIdsQuery: GetProfileIdsQueryAvo | GetProfileIdsQueryHetArchief;
	GetProfileNamesQueryVariablesAvo: GetProfileNamesQueryVariablesAvo;
	GetProfileNamesQueryVariablesHetArchief: GetProfileNamesQueryVariablesHetArchief;
	GetProfileNamesQueryVariables:
		| GetProfileNamesQueryVariablesAvo
		| GetProfileNamesQueryVariablesHetArchief;
	GetUsersQueryVariablesAvo: GetUsersQueryVariablesAvo;
	GetUsersQueryVariablesHetArchief: GetUsersQueryVariablesHetArchief;
	GetUsersQueryVariables: GetUsersQueryVariablesAvo | GetUsersQueryVariablesHetArchief;
	GetUsersCountQueryVariablesAvo: GetUsersCountQueryVariablesAvo;
	GetUsersCountQueryVariablesHetArchief: GetUsersCountQueryVariablesHetArchief;
	GetUsersCountQueryVariables:
		| GetUsersCountQueryVariablesAvo
		| GetUsersCountQueryVariablesHetArchief;
	GetIdpsQueryVariablesAvo: GetIdpsQueryVariablesAvo;
	GetIdpsQueryVariablesHetArchief: GetIdpsQueryVariablesHetArchief;
	GetIdpsQueryVariables: GetIdpsQueryVariablesAvo | GetIdpsQueryVariablesHetArchief;
	GetProfileIdsQueryVariablesAvo: GetProfileIdsQueryVariablesAvo;
	GetProfileIdsQueryVariablesHetArchief: GetProfileIdsQueryVariablesHetArchief;
	GetProfileIdsQueryVariables:
		| GetProfileIdsQueryVariablesAvo
		| GetProfileIdsQueryVariablesHetArchief;
	SearchProfileNamesQueryAvo: SearchProfileNamesQueryAvo;
	SearchProfileNamesQueryHetArchief: SearchProfileNamesQueryHetArchief;
	SearchProfileNamesQuery: SearchProfileNamesQueryAvo | SearchProfileNamesQueryHetArchief;
	SearchProfileNamesQueryVariablesAvo: SearchProfileNamesQueryVariablesAvo;
	SearchProfileNamesQueryVariablesHetArchief: SearchProfileNamesQueryVariablesHetArchief;
	SearchProfileNamesQueryVariables:
		| SearchProfileNamesQueryVariablesAvo
		| SearchProfileNamesQueryVariablesHetArchief;
};

type UserQueries = {
	GetProfileNamesDocument: TypedDocumentNode<any, any>;
	GetUsersDocument: TypedDocumentNode<any, any>;
	GetUsersCountDocument: TypedDocumentNode<any, any>;
	GetIdpsDocument: TypedDocumentNode<any, any>;
	GetProfileIdsDocument: TypedDocumentNode<any, any>;
	SearchProfileNamesDocument: TypedDocumentNode<any, any>;
};

export const USER_QUERIES: Record<AvoCoreDatabaseType, UserQueries> = {
	[AvoCoreDatabaseType.avo]: {
		GetProfileNamesDocument: GetProfileNamesDocumentAvo,
		GetUsersDocument: GetUsersDocumentAvo,
		GetUsersCountDocument: GetUsersCountDocumentAvo,
		GetIdpsDocument: GetIdpsDocumentAvo,
		GetProfileIdsDocument: GetProfileIdsDocumentAvo,
		SearchProfileNamesDocument: SearchProfileNamesDocumentAvo,
	},
	[AvoCoreDatabaseType.hetArchief]: {
		GetProfileNamesDocument: GetProfileNamesDocumentHetArchief,
		GetUsersDocument: GetUsersDocumentHetArchief,
		GetUsersCountDocument: GetUsersCountDocumentHetArchief,
		GetIdpsDocument: GetIdpsDocumentHetArchief,
		GetProfileIdsDocument: GetProfileIdsDocumentHetArchief,
		SearchProfileNamesDocument: SearchProfileNamesDocumentHetArchief,
	},
};

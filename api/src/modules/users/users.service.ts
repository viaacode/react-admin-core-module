import { forwardRef, Inject } from '@nestjs/common';
import type { AvoAuthIdpType, AvoSearchOrderDirection, AvoUserCommonUser } from '@viaa/avo2-types';
import { compact, flatten } from 'lodash';
import { DataService } from '../data';
import {
	BulkAddLomsToProfilesDocument,
	type BulkAddLomsToProfilesMutation,
	type BulkAddLomsToProfilesMutationVariables,
	BulkDeleteLomsFromProfilesDocument,
	type BulkDeleteLomsFromProfilesMutation,
	type BulkDeleteLomsFromProfilesMutationVariables,
	GetContentCountsForUsersDocument,
	type GetContentCountsForUsersQuery,
	type GetContentCountsForUsersQueryVariables,
	GetDistinctBusinessCategoriesDocument,
	type GetDistinctBusinessCategoriesQuery,
	type GetDistinctBusinessCategoriesQueryVariables,
	GetUserByIdDocument,
	type GetUserByIdQuery,
	type GetUserByIdQueryVariables,
} from '../shared/generated/graphql-db-types-avo';
import { CustomError } from '../shared/helpers/error';
import { getOrderObject } from '../shared/helpers/generate-order-gql-query';
import { getDatabaseType } from '../shared/helpers/get-database-type';
import { isAvo } from '../shared/helpers/is-avo';
import { isHetArchief } from '../shared/helpers/is-hetarchief';
import { USER_QUERIES, type UserQueryTypes } from './queries/users.queries';
import { GET_TABLE_COLUMN_TO_DATABASE_ORDER_OBJECT, isLtiIdp } from './users.consts';
import { convertUserInfoToCommonUser } from './users.converters';
import {
	type DeleteContentCounts,
	type UserInfoOverviewAvo,
	type UserInfoOverviewHetArchief,
	UserInfoType,
	type UserOverviewTableCol,
} from './users.types';

export class UsersService {
	constructor(@Inject(forwardRef(() => DataService)) protected dataService: DataService) {}

	async getById(profileId: string): Promise<AvoUserCommonUser> {
		try {
			if (!isAvo()) {
				throw new CustomError('Not supported for hetarchief only for avo');
			}

			const response = await this.dataService.execute<GetUserByIdQuery, GetUserByIdQueryVariables>(
				GetUserByIdDocument,
				{ id: profileId }
			);

			if (!response || !response.users_summary_view[0]) {
				throw new CustomError('Could not fetch user', null, {
					response,
				});
			}

			return convertUserInfoToCommonUser(
				response.users_summary_view[0],
				UserInfoType.UserInfoOverviewAvo
			);
		} catch (err) {
			throw new CustomError('Failed to get profile from the database', err, {
				variables: { id: profileId },
				query: 'GetUserById',
			});
		}
	}

	async getProfiles(
		offset: number,
		limit: number,
		sortColumn: UserOverviewTableCol,
		sortOrder: AvoSearchOrderDirection,
		tableColumnDataType: string,
		// biome-ignore lint/suspicious/noExplicitAny: todo
		where: any = {}
	): Promise<AvoUserCommonUser[]> {
		// biome-ignore lint/suspicious/noExplicitAny: todo
		let variables: any;
		try {
			const query = USER_QUERIES[getDatabaseType()].GetUsersDocument;
			variables = {
				offset,
				limit,
				where: this.getWhereWithoutDeleted(where),
				orderBy: getOrderObject(
					sortColumn,
					sortOrder,
					tableColumnDataType,
					GET_TABLE_COLUMN_TO_DATABASE_ORDER_OBJECT()
				),
			};

			const response = await this.dataService.execute<UserQueryTypes['GetUsersQuery']>(
				query,
				variables
			);

			const avoResponse = response as UserQueryTypes['GetUsersQueryAvo'];
			const hetArchiefResponse = response as UserQueryTypes['GetUsersQueryHetArchief'];

			// Convert user format to profile format since we initially wrote the ui to deal with profiles
			const userProfileObjects = (avoResponse?.users_summary_view ||
				hetArchiefResponse?.users_profile ||
				[]) as UserInfoOverviewAvo[] | UserInfoOverviewHetArchief[];

			const profiles: AvoUserCommonUser[] = compact(
				userProfileObjects.map((userInfo) => {
					return convertUserInfoToCommonUser(
						userInfo,
						isAvo() ? UserInfoType.UserInfoOverviewAvo : UserInfoType.UserInfoOverviewHetArchief
					);
				})
			);

			if (!profiles) {
				throw new CustomError('Response does not contain any profiles', null, {
					response,
				});
			}

			// biome-ignore lint/suspicious/noExplicitAny: todo
			return profiles as any[];
		} catch (err) {
			throw new CustomError('Failed to get profiles from the database', err, {
				variables,
				query: 'GET_USERS',
			});
		}
	}

	/**
	 * Count all users that match the filters. Separate from getProfiles, since counting is slow and the count is the same
	 * for every page
	 */
	// biome-ignore lint/suspicious/noExplicitAny: todo
	async getProfilesCount(where: any = {}): Promise<number> {
		const variables = { where: this.getWhereWithoutDeleted(where) };
		try {
			const response = await this.dataService.execute<
				UserQueryTypes['GetUsersCountQuery'],
				UserQueryTypes['GetUsersCountQueryVariables']
			>(USER_QUERIES[getDatabaseType()].GetUsersCountDocument, variables);

			return (
				(response as UserQueryTypes['GetUsersCountQueryAvo'])?.users_summary_view_aggregate
					?.aggregate?.count ||
				(response as UserQueryTypes['GetUsersCountQueryHetArchief'])?.users_profile_aggregate
					?.aggregate?.count ||
				0
			);
		} catch (err) {
			throw new CustomError('Failed to count the profiles in the database', err, {
				variables,
				query: 'GET_USERS_COUNT',
			});
		}
	}

	// biome-ignore lint/suspicious/noExplicitAny: todo
	private getWhereWithoutDeleted(where: any) {
		// Hetarchief doesn't have a is_deleted column yet
		if (isHetArchief()) {
			return where;
		}
		return {
			...where,
			_and: [...(where?._and || []), { is_deleted: { _eq: false } }],
		};
	}

	async getNamesByProfileIds(profileIds: string[]): Promise<Partial<AvoUserCommonUser>[]> {
		try {
			const response = await this.dataService.execute<
				UserQueryTypes['GetProfileNamesQuery'],
				UserQueryTypes['GetProfileNamesQueryVariables']
			>(USER_QUERIES[getDatabaseType()].GetProfileNamesDocument, {
				profileIds,
			});

			/* istanbul ignore next */
			if (isHetArchief()) {
				return (
					(response as UserQueryTypes['GetProfileNamesQueryHetArchief'])?.users_profile || []
				).map(
					(
						profileEntry: UserQueryTypes['GetProfileNamesQueryHetArchief']['users_profile'][0]
					): Partial<AvoUserCommonUser> => ({
						profileId: profileEntry.id,
						fullName: profileEntry.full_name || undefined,
						email: profileEntry.mail || undefined,
					})
				);
			} else {
				return (
					(response as UserQueryTypes['GetProfileNamesQueryAvo'])?.users_summary_view || []
				).map(
					(
						profileEntry: UserQueryTypes['GetProfileNamesQueryAvo']['users_summary_view'][0]
					): Partial<AvoUserCommonUser> => ({
						profileId: profileEntry.profile_id,
						fullName: profileEntry.full_name || undefined,
						email: profileEntry.mail || undefined,
					})
				);
			}
		} catch (err) {
			throw new CustomError('Failed to get profile names from the database', err, {
				profileIds,
				query: 'GET_PROFILE_NAMES',
			});
		}
	}

	/**
	 * Lightweight search on name and email, used by the profile picker (eg: owner filter in the admin dashboard)
	 * Filters on the first_name, last_name and mail columns so the trigram indexes on shared.users can be used
	 * @param name
	 * @param limit
	 */
	async searchProfileNames(
		name: string | null,
		limit: number
	): Promise<Partial<AvoUserCommonUser>[]> {
		let variables: UserQueryTypes['SearchProfileNamesQueryVariables'] | null = null;
		try {
			const where = getSearchProfileNamesWhere(name);
			variables = {
				limit,
				where: isHetArchief() ? where : { _and: [where, { is_deleted: { _eq: false } }] },
			};
			const response = await this.dataService.execute<
				UserQueryTypes['SearchProfileNamesQuery'],
				UserQueryTypes['SearchProfileNamesQueryVariables']
			>(USER_QUERIES[getDatabaseType()].SearchProfileNamesDocument, variables);

			/* istanbul ignore next */
			if (isHetArchief()) {
				return (
					(response as UserQueryTypes['SearchProfileNamesQueryHetArchief'])?.users_profile || []
				).map(
					(profileEntry): Partial<AvoUserCommonUser> => ({
						profileId: profileEntry.id,
						fullName: profileEntry.full_name || undefined,
						email: profileEntry.mail || undefined,
					})
				);
			}
			return (
				(response as UserQueryTypes['SearchProfileNamesQueryAvo'])?.users_common_users || []
			).map(
				(profileEntry): Partial<AvoUserCommonUser> => ({
					profileId: profileEntry.profile_id,
					fullName: profileEntry.full_name || undefined,
					email: profileEntry.mail || undefined,
				})
			);
		} catch (err) {
			throw new CustomError('Failed to search profile names in the database', err, {
				variables,
				query: 'SEARCH_PROFILE_NAMES',
			});
		}
	}

	async getProfileIds(
		where?: UserQueryTypes['GetProfileIdsQueryVariables']['where']
	): Promise<string[]> {
		let variables: UserQueryTypes['GetProfileIdsQueryVariables'] | null = null;
		try {
			variables = {
				where: where || {},
			};
			const response = await this.dataService.execute<
				UserQueryTypes['GetProfileIdsQuery'],
				UserQueryTypes['GetProfileIdsQueryVariables']
			>(USER_QUERIES[getDatabaseType()].GetProfileIdsDocument, variables);

			if (isAvo()) {
				// avo
				return compact(
					((response as UserQueryTypes['GetProfileIdsQueryAvo']).users_summary_view || []).map(
						(user) => user?.profile_id
					)
				);
			}
			// archief
			return compact(
				((response as UserQueryTypes['GetProfileIdsQueryHetArchief']).users_profile || []).map(
					(user) => user?.id
				)
			);
		} catch (err) {
			throw new CustomError('Failed to get profile ids from the database', err, {
				variables,
				query: 'GET_PROFILE_IDS',
			});
		}
	}

	async fetchDistinctBusinessCategories(): Promise<string[]> {
		if (isHetArchief()) {
			return [];
		}

		try {
			const response = await this.dataService.execute<
				GetDistinctBusinessCategoriesQuery,
				GetDistinctBusinessCategoriesQueryVariables
			>(GetDistinctBusinessCategoriesDocument);

			return compact((response.users_profiles || []).map((profile) => profile.business_category));
		} catch (err) {
			throw new CustomError('Failed to get distinct business categories from profiles', err, {
				query: 'GET_DISTINCT_BUSINESS_CATEGORIES',
			});
		}
	}

	async fetchIdps(): Promise<AvoAuthIdpType[]> {
		try {
			const response = await this.dataService.execute<
				UserQueryTypes['GetIdpsQuery'],
				UserQueryTypes['GetIdpsQueryVariables']
			>(USER_QUERIES[getDatabaseType()].GetIdpsDocument);

			/* istanbul ignore next */
			if (isHetArchief()) {
				return (
					(response as UserQueryTypes['GetIdpsQueryHetArchief']).users_identity_provider || []
				).map((idp) => idp.name as AvoAuthIdpType);
			}

			return ((response as UserQueryTypes['GetIdpsQueryAvo']).users_idps || [])
				.filter((idp) => !isLtiIdp(idp.value))
				.map((idp) => idp.value as AvoAuthIdpType);
		} catch (err) {
			throw new CustomError('Failed to get idps from the database', err, {
				query: 'GET_IDPS',
			});
		}
	}

	async fetchPublicAndPrivateCounts(profileIds: string[]): Promise<DeleteContentCounts> {
		if (isHetArchief()) {
			console.info("fetching counts isn't supported for hetarchief");
			return {
				publicCollections: 0,
				privateCollections: 0,
				publicBundles: 0,
				privateBundles: 0,
				publicAssignments: 0,
				publicAssignmentPupilCollections: 0,
				privateAssignments: 0,
				privateAssignmentPupilCollections: 0,
				publicContentPages: 0,
				privateContentPages: 0,
				bookmarks: 0,
				quickLanes: 0,
			};
		}

		try {
			const response = await this.dataService.execute<
				GetContentCountsForUsersQuery,
				GetContentCountsForUsersQueryVariables
			>(GetContentCountsForUsersDocument, {
				profileIds,
			});

			return {
				publicCollections: response.publicCollections?.aggregate?.count || 0,
				privateCollections: response.privateCollections?.aggregate?.count || 0,
				publicBundles: response.publicBundles?.aggregate?.count || 0,
				privateBundles: response.privateBundles?.aggregate?.count || 0,
				publicAssignments: response.publicAssignments?.aggregate?.count || 0,
				publicAssignmentPupilCollections:
					response.publicAssignmentPupilCollections?.aggregate?.count || 0,
				privateAssignments: response.privateAssignments?.aggregate?.count || 0,
				privateAssignmentPupilCollections:
					response.privateAssignmentPupilCollections?.aggregate?.count || 0,
				publicContentPages: response.publicContentPages?.aggregate?.count || 0,
				privateContentPages: response.privateContentPages?.aggregate?.count || 0,
				bookmarks:
					(response.collectionBookmarks?.aggregate?.count || 0) +
					(response.itemBookmarks?.aggregate?.count || 0),
				quickLanes: response.quickLanes?.aggregate?.count || 0,
			};
		} catch (err) {
			throw new CustomError('Failed to get content counts for users from the database', err, {
				profileIds,
				query: 'GetContentCountsForUsers',
			});
		}
	}

	async bulkAddLomsToProfiles(lomIds: string[], profileIds: string[]): Promise<void> {
		if (isHetArchief()) {
			console.info("adding subjects to profiles isn't supported for hetarchief");
			return;
		}

		try {
			// First remove the subjects, so we can add them without duplicate conflicts
			await this.bulkRemoveLomsFromProfiles(lomIds, profileIds);

			// Add the subjects
			await this.dataService.execute<
				BulkAddLomsToProfilesMutation,
				BulkAddLomsToProfilesMutationVariables
			>(BulkAddLomsToProfilesDocument, {
				loms: flatten(
					lomIds.map((lomId) =>
						profileIds.map((profileId) => ({
							lom_id: lomId,
							profile_id: profileId,
						}))
					)
				),
			});
		} catch (err) {
			throw new CustomError('Failed to bulk add loms to profiles', err, {
				lomIds,
				profileIds,
				query: 'BulkAddLomsToProfiles',
			});
		}
	}

	async bulkRemoveLomsFromProfiles(lomIds: string[], profileIds: string[]): Promise<void> {
		if (isHetArchief()) {
			console.info("removing loms from profiles isn't supported for hetarchief");
			return;
		}

		try {
			await this.dataService.execute<
				BulkDeleteLomsFromProfilesMutation,
				BulkDeleteLomsFromProfilesMutationVariables
			>(BulkDeleteLomsFromProfilesDocument, {
				lomIds,
				profileIds,
			});
		} catch (err) {
			throw new CustomError('Failed to bulk delete loms from profiles', err, {
				lomIds,
				profileIds,
				query: 'BulkDeleteLomsFromProfiles',
			});
		}
	}
}

/**
 * Every word in the search term has to match the first name, last name or email of the user
 * eg: "jelle van" => (first_name ~ jelle OR last_name ~ jelle OR mail ~ jelle) AND (first_name ~ van OR ...)
 * @param name
 */
export function getSearchProfileNamesWhere(name: string | null | undefined): {
	_and: { _or: Partial<Record<'first_name' | 'last_name' | 'mail', { _ilike: string }>>[] }[];
} {
	const words = (name || '').trim().split(/\s+/).filter(Boolean);
	return {
		_and: words.map((word) => {
			const escapedWord = word.replace(/[\\%_]/g, (char) => `\\${char}`);
			const wildcardWord = `%${escapedWord}%`;
			return {
				_or: [
					{ first_name: { _ilike: wildcardWord } },
					{ last_name: { _ilike: wildcardWord } },
					{ mail: { _ilike: wildcardWord } },
				],
			};
		}),
	};
}

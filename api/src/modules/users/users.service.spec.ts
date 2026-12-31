import { AvoCoreDatabaseType, AvoSearchOrderDirection } from '@viaa/avo2-types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DataService } from '../data';
import { getSearchProfileNamesWhere, UsersService } from './users.service';

describe('getSearchProfileNamesWhere', () => {
	it('should return an empty _and when no name is given', () => {
		expect(getSearchProfileNamesWhere(null)).toEqual({ _and: [] });
		expect(getSearchProfileNamesWhere('   ')).toEqual({ _and: [] });
	});

	it('should require every word to match the first name, last name or email', () => {
		expect(getSearchProfileNamesWhere(' jelle  van ')).toEqual({
			_and: [
				{
					_or: [
						{ first_name: { _ilike: '%jelle%' } },
						{ last_name: { _ilike: '%jelle%' } },
						{ mail: { _ilike: '%jelle%' } },
					],
				},
				{
					_or: [
						{ first_name: { _ilike: '%van%' } },
						{ last_name: { _ilike: '%van%' } },
						{ mail: { _ilike: '%van%' } },
					],
				},
			],
		});
	});

	it('should escape like wildcards in the search term', () => {
		expect(getSearchProfileNamesWhere('a_b%c\\d')._and[0]._or[0]).toEqual({
			first_name: { _ilike: '%a\\_b\\%c\\\\d%' },
		});
	});
});

describe('users and count queries', () => {
	const mockDataService = { execute: vi.fn() };
	const usersService = new UsersService(mockDataService as unknown as DataService);
	const where = { _and: [{ group_id: { _eq: 4 } }] };
	const getProfiles = () =>
		usersService.getProfiles(500, 500, 'profileId', AvoSearchOrderDirection.ASC, 'string', where);

	const getExecutedQuery = () => {
		const [document, variables] = mockDataService.execute.mock.calls[0];
		const definition = document.definitions[0];
		return {
			name: definition.name.value,
			fields: definition.selectionSet.selections.map(
				(selection: { name: { value: string } }) => selection.name.value
			),
			variables,
		};
	};

	beforeEach(() => {
		mockDataService.execute.mockReset();
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it.each([
		[
			AvoCoreDatabaseType.avo,
			'users_summary_view',
			{ profile_id: 'asc_nulls_last' },
			{ _and: [...where._and, { is_deleted: { _eq: false } }] },
		],
		[AvoCoreDatabaseType.hetArchief, 'users_profile', { id: 'asc_nulls_last' }, where],
	])(
		'should fetch users without counting them for %s',
		async (databaseType, field, order, expectedWhere) => {
			vi.stubEnv('DATABASE_APPLICATION_TYPE', databaseType);
			mockDataService.execute.mockResolvedValue({ [field]: [] });

			expect(await getProfiles()).toEqual([]);
			expect(mockDataService.execute).toHaveBeenCalledTimes(1);
			expect(getExecutedQuery()).toEqual({
				name: 'getUsers',
				fields: [field],
				variables: { offset: 500, limit: 500, where: expectedWhere, orderBy: [order] },
			});
		}
	);

	it.each([
		[
			AvoCoreDatabaseType.avo,
			'users_summary_view_aggregate',
			{ _and: [...where._and, { is_deleted: { _eq: false } }] },
		],
		[AvoCoreDatabaseType.hetArchief, 'users_profile_aggregate', where],
	])('should only count the users for %s', async (databaseType, field, expectedWhere) => {
		vi.stubEnv('DATABASE_APPLICATION_TYPE', databaseType);
		mockDataService.execute.mockResolvedValue({ [field]: { aggregate: { count: 1234 } } });

		expect(await usersService.getProfilesCount(where)).toBe(1234);
		expect(getExecutedQuery()).toEqual({
			name: 'getUsersCount',
			fields: [field],
			variables: { where: expectedWhere },
		});
	});
});

describe('fetchIdps', () => {
	const mockDataService = { execute: vi.fn() };
	const usersService = new UsersService(mockDataService as unknown as DataService);

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('should not return the lti idps, since those are the websites of the embeds', async () => {
		vi.stubEnv('DATABASE_APPLICATION_TYPE', AvoCoreDatabaseType.avo);
		mockDataService.execute.mockResolvedValue({
			users_idps: [
				{ value: 'HETARCHIEF' },
				{ value: 'LTI_ANONYMOUS' },
				{ value: 'LTI_BOOKWIDGETS' },
				{ value: 'LTI_SMARTSCHOOL' },
				{ value: 'SMARTSCHOOL' },
			],
		});

		expect(await usersService.fetchIdps()).toEqual(['HETARCHIEF', 'SMARTSCHOOL']);
	});
});

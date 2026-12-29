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

describe('getProfiles', () => {
	const mockDataService = { execute: vi.fn() };
	const usersService = new UsersService(mockDataService as unknown as DataService);

	const getProfiles = (includeCount?: boolean) =>
		usersService.getProfiles(
			500,
			500,
			'profileId',
			AvoSearchOrderDirection.ASC,
			'string',
			{},
			includeCount
		);

	beforeEach(() => {
		mockDataService.execute.mockReset();
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('should count the users by default', async () => {
		vi.stubEnv('DATABASE_APPLICATION_TYPE', AvoCoreDatabaseType.avo);
		mockDataService.execute.mockResolvedValue({
			users_summary_view: [],
			users_summary_view_aggregate: { aggregate: { count: 1234 } },
		});

		expect(await getProfiles()).toEqual([[], 1234]);
		expect(mockDataService.execute.mock.calls[0][1].includeCount).toBe(true);
	});

	it('should skip the count when it is not needed', async () => {
		vi.stubEnv('DATABASE_APPLICATION_TYPE', AvoCoreDatabaseType.avo);
		mockDataService.execute.mockResolvedValue({ users_summary_view: [] });

		expect(await getProfiles(false)).toEqual([[], 0]);
		expect(mockDataService.execute.mock.calls[0][1].includeCount).toBe(false);
	});

	it.each([
		[AvoCoreDatabaseType.avo, { profile_id: 'asc_nulls_last' }],
		[AvoCoreDatabaseType.hetArchief, { id: 'asc_nulls_last' }],
	])('should be able to sort on the profile id for %s', async (databaseType, expectedOrder) => {
		vi.stubEnv('DATABASE_APPLICATION_TYPE', databaseType);
		mockDataService.execute.mockResolvedValue({});

		await getProfiles(false);

		expect(mockDataService.execute.mock.calls[0][1].orderBy).toEqual([expectedOrder]);
	});
});

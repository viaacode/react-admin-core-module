import { Test, type TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataService } from '../data';
import { AssignmentsService } from './assignments.service';

const mockDataService = { execute: vi.fn() };

describe('AssignmentsService', () => {
	let assignmentsService: AssignmentsService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [AssignmentsService, { provide: DataService, useValue: mockDataService }],
		}).compile();

		assignmentsService = module.get(AssignmentsService);
		mockDataService.execute.mockReset();
		mockDataService.execute.mockResolvedValue({ app_assignments_v2: [] });
	});

	const getWhere = () => mockDataService.execute.mock.calls[0][1].where;

	it('returns all public assignments by default', async () => {
		await assignmentsService.fetchPublicAssignmentsByTitleOrId('goden', 20);

		expect(getWhere()).toEqual({
			_or: [{ title: { _ilike: '%goden%' } }],
			is_deleted: { _eq: false },
			is_public: { _eq: true },
		});
	});

	it('also searches by id when a uuid is passed', async () => {
		const id = 'f7a6b555-889a-4ad0-90f1-2e99ca3ea81c';
		await assignmentsService.fetchPublicAssignmentsByTitleOrId(id, 20);

		expect(getWhere()._or).toEqual([{ title: { _ilike: `%${id}%` } }, { id: { _eq: id } }]);
	});

	it('can restrict the assignments to editorial ones without a deadline', async () => {
		await assignmentsService.fetchPublicAssignmentsByTitleOrId(undefined, 20, true);

		expect(getWhere()).toEqual({
			_or: [{ title: { _ilike: '%%' } }],
			is_deleted: { _eq: false },
			is_public: { _eq: true },
			quality_labels: { label: { _eq: 'REDACTIE' } },
			deadline_at: { _is_null: true },
		});
	});
});

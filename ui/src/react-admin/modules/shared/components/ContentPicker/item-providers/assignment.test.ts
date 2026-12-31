import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssignmentService } from '~modules/assignment/assignment.service';
import { retrieveAssignments } from './assignment';

vi.mock('~modules/assignment/assignment.service', () => ({
	AssignmentService: { fetchAssignmentsByTitleOrId: vi.fn() },
}));

describe('retrieveAssignments', () => {
	beforeEach(() => {
		vi.mocked(AssignmentService.fetchAssignmentsByTitleOrId).mockReset().mockResolvedValue([]);
	});

	it('does not reuse the cached unrestricted results for a restricted picker', async () => {
		await retrieveAssignments('goden', 20);
		await retrieveAssignments('goden', 20, undefined, undefined, true);

		expect(vi.mocked(AssignmentService.fetchAssignmentsByTitleOrId).mock.calls).toEqual([
			['goden', 20, false],
			['goden', 20, true],
		]);
	});
});

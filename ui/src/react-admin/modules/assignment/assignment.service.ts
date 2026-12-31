import type { AvoAssignmentAssignment } from '@viaa/avo2-types';
import queryString from 'query-string';
import { fetchWithLogoutJson } from '~shared/helpers/fetch-with-logout';
import { getAdminCoreApiUrl } from '~shared/helpers/get-proxy-url-from-admin-core-config';

export class AssignmentService {
	/**
	 * Retrieve assignments.
	 *
	 * @param titleOrId the partial title or full id of the assignment
	 * @param limit Numeric value to define the maximum amount of items in response.
	 * @param onlyEditorialWithoutDeadline Only return assignments made by the editors of meemoo, that have no deadline
	 * @returns Assignments limited by `limit`.
	 */
	static async fetchAssignmentsByTitleOrId(
		titleOrId: string | null,
		limit: number,
		onlyEditorialWithoutDeadline = false
	): Promise<AvoAssignmentAssignment[]> {
		return await fetchWithLogoutJson(
			queryString.stringifyUrl({
				url: `${getAdminCoreApiUrl()}/admin/assignments/public`,
				query: {
					titleOrId,
					limit,
					onlyEditorialWithoutDeadline,
				},
			}),
			{ throwOnNullResponse: true }
		);
	}
}

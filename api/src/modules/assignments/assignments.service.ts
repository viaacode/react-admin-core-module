import { forwardRef, Inject } from '@nestjs/common';
import type { AvoAssignmentAssignment } from '@viaa/avo2-types';
import { DataService } from '../data';
import {
	GetPublicAssignmentsByTitleOrIdDocument,
	type GetPublicAssignmentsByTitleOrIdQuery,
	type GetPublicAssignmentsByTitleOrIdQueryVariables,
} from '../shared/generated/graphql-db-types-avo';
import { CustomError } from '../shared/helpers/error';
import { isUuid } from '../shared/helpers/uuid';
import { EDITORIAL_QUALITY_LABEL } from './assignments.consts';

export class AssignmentsService {
	constructor(@Inject(forwardRef(() => DataService)) protected dataService: DataService) {
		// Nothing to do here
	}

	public async fetchPublicAssignmentsByTitleOrId(
		titleOrId: string | null,
		limit: number,
		onlyEditorialWithoutDeadline = false
	): Promise<AvoAssignmentAssignment[]> {
		try {
			const variables: GetPublicAssignmentsByTitleOrIdQueryVariables = {
				where: {
					_or: [
						{ title: { _ilike: `%${titleOrId ?? ''}%` } },
						...(isUuid(titleOrId) ? [{ id: { _eq: titleOrId } }] : []),
					],
					is_deleted: { _eq: false },
					is_public: { _eq: true },
					...(onlyEditorialWithoutDeadline
						? {
								quality_labels: { label: { _eq: EDITORIAL_QUALITY_LABEL } },
								deadline_at: { _is_null: true },
							}
						: {}),
				},
				limit,
			};
			const response = await this.dataService.execute<
				GetPublicAssignmentsByTitleOrIdQuery,
				GetPublicAssignmentsByTitleOrIdQueryVariables
			>(GetPublicAssignmentsByTitleOrIdDocument, variables);

			return (response.app_assignments_v2 || []) as AvoAssignmentAssignment[];
		} catch (err) {
			const error = new CustomError('Failed to fetch assignment by title or id', err, {
				titleOrId,
				limit,
				onlyEditorialWithoutDeadline,
				query: 'GetPublicAssignmentsByTitleOrId',
			});
			console.log(error);
			error.innerException = null;
			throw error;
		}
	}
}

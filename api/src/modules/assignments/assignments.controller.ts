import { addPrefix } from '../shared/helpers/add-route-prefix';
import {
	Controller,
	DefaultValuePipe,
	Get,
	ParseBoolPipe,
	ParseIntPipe,
	Query,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import type { AvoAssignmentAssignment } from '@viaa/avo2-types';
import { AssignmentsService } from './assignments.service';

@ApiTags('Assignments')
@Controller(addPrefix(process, 'assignments'))
export class AssignmentsController {
	constructor(private assignmentsService: AssignmentsService) {}

	@Get('public')
	@ApiQuery({
		name: 'titleOrId',
		description: 'The partial title or the full uuid of the assignment',
		required: false,
		type: String,
	})
	@ApiQuery({
		name: 'limit',
		description: 'The number of results you want to receive',
		required: true,
		type: Number,
		example: 5,
	})
	@ApiQuery({
		name: 'onlyEditorialWithoutDeadline',
		description:
			'Only return the assignments that were made by the editors of meemoo and that have no deadline',
		required: false,
		type: Boolean,
	})
	public async fetchPublicAssignmentsByTitleOrId(
		@Query('titleOrId') titleOrId: string | undefined,
		@Query('limit', ParseIntPipe) limit: number,
		@Query('onlyEditorialWithoutDeadline', new DefaultValuePipe(false), ParseBoolPipe)
		onlyEditorialWithoutDeadline: boolean
	): Promise<AvoAssignmentAssignment[]> {
		return this.assignmentsService.fetchPublicAssignmentsByTitleOrId(
			titleOrId,
			limit,
			onlyEditorialWithoutDeadline
		);
	}
}

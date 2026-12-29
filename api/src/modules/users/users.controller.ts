import {
	Body,
	Controller,
	Delete,
	forwardRef,
	Get,
	Inject,
	Param,
	Patch,
	Post,
	Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
	type AvoAuthIdpType,
	type AvoSearchOrderDirection,
	type AvoUserCommonUser,
	PermissionName,
} from '@viaa/avo2-types';
import { RequireAnyPermissions } from '../shared/decorators/require-any-permissions.decorator';
import { addPrefix } from '../shared/helpers/add-route-prefix';

import { UsersService } from './users.service';
import type {
	CountProfilesBody,
	DeleteContentCounts,
	QueryProfilesBody,
	UserOverviewTableCol,
} from './users.types';

@ApiTags('Users')
@Controller(addPrefix(process, 'users'))
export class UsersController {
	constructor(
		@Inject(forwardRef(() => UsersService))
		protected usersService: UsersService
	) {}

	/**
	 * @deprecated use POST /users instead to avoid issues with query params getting too big for the url
	 * @param offset
	 * @param limit
	 * @param sortColumn
	 * @param sortOrder
	 * @param tableColumnDataType
	 * @param where
	 */
	@Get('')
	@RequireAnyPermissions(
		PermissionName.VIEW_USERS,
		PermissionName.EDIT_ANY_USER,
		PermissionName.EDIT_ANY_COLLECTIONS,
		PermissionName.VIEW_USERS_IN_SAME_COMPANY
	)
	async getProfiles(
		@Query('offset') offset: string,
		@Query('limit') limit: string,
		@Query('sortColumn') sortColumn: UserOverviewTableCol,
		@Query('sortOrder') sortOrder: AvoSearchOrderDirection,
		@Query('tableColumnDataType') tableColumnDataType: string,
		@Query('where') where = '{}'
	): Promise<AvoUserCommonUser[]> {
		return this.usersService.getProfiles(
			parseInt(offset || '0', 10),
			parseInt(limit || '50', 10),
			sortColumn,
			sortOrder,
			tableColumnDataType,
			JSON.parse(where)
		);
	}

	@Post('')
	@RequireAnyPermissions(
		PermissionName.VIEW_USERS,
		PermissionName.EDIT_ANY_USER,
		PermissionName.EDIT_ANY_COLLECTIONS,
		PermissionName.VIEW_USERS_IN_SAME_COMPANY
	)
	async getProfilesPost(@Body() body: QueryProfilesBody): Promise<AvoUserCommonUser[]> {
		return this.usersService.getProfiles(
			parseInt(body.offset || '0', 10),
			parseInt(body.limit || '50', 10),
			body.sortColumn,
			body.sortOrder,
			body.tableColumnDataType,
			JSON.parse(body.where)
		);
	}

	@Post('count')
	@RequireAnyPermissions(
		PermissionName.VIEW_USERS,
		PermissionName.EDIT_ANY_USER,
		PermissionName.EDIT_ANY_COLLECTIONS,
		PermissionName.VIEW_USERS_IN_SAME_COMPANY
	)
	async getProfilesCount(@Body() body: CountProfilesBody): Promise<number> {
		return this.usersService.getProfilesCount(JSON.parse(body.where));
	}

	@Get('names')
	@RequireAnyPermissions(
		PermissionName.EDIT_ANY_USER,
		PermissionName.VIEW_COLLECTIONS_OVERVIEW,
		PermissionName.VIEW_BUNDLES_OVERVIEW,
		PermissionName.EDIT_OWN_CONTENT_PAGES,
		PermissionName.EDIT_ANY_CONTENT_PAGES,
		PermissionName.VIEW_USERS_IN_SAME_COMPANY
	)
	async getNamesByProfileIds(
		@Query('profileIds') profileIds: string[]
	): Promise<Partial<AvoUserCommonUser>[]> {
		return this.usersService.getNamesByProfileIds(profileIds);
	}

	/**
	 * Lightweight search on name and email for the profile picker (eg: owner filter in the admin dashboard)
	 * @param name
	 * @param limit
	 */
	@Get('search-names')
	@RequireAnyPermissions(
		PermissionName.VIEW_USERS,
		PermissionName.EDIT_ANY_USER,
		PermissionName.EDIT_ANY_COLLECTIONS,
		PermissionName.VIEW_USERS_IN_SAME_COMPANY
	)
	async searchProfileNames(
		@Query('name') name: string | undefined,
		@Query('limit') limit: string | undefined
	): Promise<Partial<AvoUserCommonUser>[]> {
		return this.usersService.searchProfileNames(
			name || null,
			Math.min(parseInt(limit || '20', 10) || 20, 50)
		);
	}

	@Get('ids')
	@RequireAnyPermissions(PermissionName.EDIT_ANY_USER)
	async getProfileIds(@Query('where') where = '{}'): Promise<string[]> {
		return this.usersService.getProfileIds(JSON.parse(where));
	}

	@Get('business-categories')
	@RequireAnyPermissions(PermissionName.VIEW_USERS)
	async fetchDistinctBusinessCategories(): Promise<string[]> {
		return this.usersService.fetchDistinctBusinessCategories();
	}

	@Get('idps')
	@RequireAnyPermissions(PermissionName.VIEW_USERS)
	async fetchIdps(): Promise<AvoAuthIdpType[]> {
		return this.usersService.fetchIdps();
	}

	@Get('counts')
	@RequireAnyPermissions(PermissionName.EDIT_ANY_USER)
	async fetchPublicAndPrivateCounts(
		@Query('profileIds') profileIds: string[]
	): Promise<DeleteContentCounts> {
		return this.usersService.fetchPublicAndPrivateCounts(profileIds);
	}

	@Patch('loms')
	@RequireAnyPermissions(PermissionName.EDIT_ANY_USER)
	async bulkAddLomsToProfiles(
		@Body() body: { lomIds: string[]; profileIds: string[] }
	): Promise<void> {
		return this.usersService.bulkAddLomsToProfiles(body.lomIds, body.profileIds);
	}

	@Delete('loms')
	@RequireAnyPermissions(PermissionName.EDIT_ANY_USER)
	async bulkRemoveLomsFromProfiles(
		@Body() body: { lomIds: string[]; profileIds: string[] }
	): Promise<void> {
		return this.usersService.bulkRemoveLomsFromProfiles(body.lomIds, body.profileIds);
	}

	@Get(':id')
	@RequireAnyPermissions(
		PermissionName.VIEW_USERS,
		PermissionName.EDIT_ANY_USER,
		PermissionName.EDIT_ANY_COLLECTIONS,
		PermissionName.VIEW_USERS_IN_SAME_COMPANY
	)
	async getUser(@Param('id') id: string): Promise<AvoUserCommonUser> {
		return this.usersService.getById(id);
	}
}

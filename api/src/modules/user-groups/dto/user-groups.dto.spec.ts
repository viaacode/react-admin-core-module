import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { UpdateUserGroupsDto } from './user-groups.dto';

const validateBody = (body: unknown): Promise<UpdateUserGroupsDto> =>
	new ValidationPipe({ transform: true }).transform(body, {
		type: 'body',
		metatype: UpdateUserGroupsDto,
	});

describe('UpdateUserGroupsDto', () => {
	it('should accept the uuids of the hetarchief database', async () => {
		const body = {
			updates: [
				{
					userGroupId: 'c56d95aa-e918-47ca-b102-486c9449fc4a',
					permissionId: 'b53def44-7b00-402c-9014-e2fd3e3db06c',
					hasPermission: true,
				},
			],
		};
		await expect(validateBody(body)).resolves.toEqual(body);
	});

	// https://meemoo.atlassian.net/browse/AVO-4174
	it('should accept the integer ids of the avo database without changing their type', async () => {
		const body = { updates: [{ userGroupId: '5', permissionId: 12, hasPermission: false }] };
		await expect(validateBody(body)).resolves.toEqual(body);
	});

	it.each(['', 'abc', '12abc', -1, 1.5, null, undefined, ['12'], { _is_null: false }])(
		'should reject %j as an id',
		async (id) => {
			await expect(
				validateBody({ updates: [{ userGroupId: '5', permissionId: id, hasPermission: true }] })
			).rejects.toThrow();
			await expect(
				validateBody({ updates: [{ userGroupId: id, permissionId: 12, hasPermission: true }] })
			).rejects.toThrow();
		}
	);
});

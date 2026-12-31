import type { AvoUserCommonUser } from '@viaa/avo2-types';
import { convertUserInfoToCommonUser } from './users.converters';
import { MOCK_HETARCHIEF_USER } from './users.converters.mock';
import { type UserInfoOverviewAvo, UserInfoType } from './users.types';

describe('User converter helpers', () => {
	it('should convert HetArchiefUser to CommonUser format', () => {
		const commonUser: AvoUserCommonUser = convertUserInfoToCommonUser(
			MOCK_HETARCHIEF_USER,
			UserInfoType.HetArchiefUser
		);
		expect(commonUser).toBeDefined();
		expect(commonUser.profileId).toEqual(MOCK_HETARCHIEF_USER.id);
		expect(commonUser.userId).toEqual(MOCK_HETARCHIEF_USER.id);
		expect(commonUser.userGroup.label).toEqual(MOCK_HETARCHIEF_USER.groupName);
		expect(commonUser.organisation.or_id).toEqual(MOCK_HETARCHIEF_USER.organisationId);
		expect(commonUser.organisation.name).toEqual(MOCK_HETARCHIEF_USER.organisationName);
	});

	it('should not show the lti links of an avo user as idps', () => {
		const commonUser: AvoUserCommonUser = convertUserInfoToCommonUser(
			{
				profile_id: 'profile-id',
				profile: {},
				idps: [
					{ id: 1, idp: 'LTI_SMARTSCHOOL', idp_user_id: 'lti-id' },
					{ id: 2, idp: 'SMARTSCHOOL', idp_user_id: 'smartschool-id' },
				],
			} as unknown as UserInfoOverviewAvo,
			UserInfoType.UserInfoOverviewAvo
		);
		expect(commonUser.idps).toEqual({ SMARTSCHOOL: 'smartschool-id' });
	});
});

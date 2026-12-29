import { useQuery } from '@tanstack/react-query';
import { UserService } from '~modules/user/user.service';
import { QUERY_KEYS } from '~shared/types';

/**
 * Number of users that match the filters. Only depends on the filters, so going to another page or sorting the table
 * doesn't count again
 */
// biome-ignore lint/suspicious/noExplicitAny: todo
export const useGetProfilesCount = (where: any) => {
	return useQuery({
		queryKey: [QUERY_KEYS.GET_PROFILES_COUNT, where],
		queryFn: () => UserService.getProfilesCount(where || {}),
	});
};

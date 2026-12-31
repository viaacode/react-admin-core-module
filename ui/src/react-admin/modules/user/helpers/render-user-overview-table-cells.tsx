import type { TagOption } from '@viaa/avo2-components';
import { TagList } from '@viaa/avo2-components';

import {
	type AvoEducationOrganizationOrganization,
	AvoLomLomSchemeType,
	type AvoUserCommonUser,
} from '@viaa/avo2-types';
import { compact, isNil } from 'es-toolkit';
import type { ReactNode } from 'react';
import { AdminConfigManager, ToastType } from '~core/config';
import { AdminCoreIconName } from '~core/config/config.types';
import { hasTempAccess } from '~modules/user/helpers/has-temp-access';
import type { Idp, UserOverviewTableCol, UserTableState } from '~modules/user/user.types';
import ActionsDropdown from '~shared/components/ActionsDropdown/ActionsDropdown';
import { Icon } from '~shared/components/Icon/Icon';
import { Link } from '~shared/components/Link/Link';
import { formatDateString } from '~shared/helpers/formatters/date';
import { idpMapsToTagList } from '~shared/helpers/idps-to-taglist';
import { isAvo } from '~shared/helpers/is-avo';
import { buildLink } from '~shared/helpers/routing/link';
import { showToast } from '~shared/helpers/show-toast';
import { stringsToTagList } from '~shared/helpers/strings-to-taglist';
import { tHtml, tText } from '~shared/helpers/translation-functions';
import { truncateTableValue } from '~shared/helpers/truncate';
import { AVO, HET_ARCHIEF } from '~shared/types';

type ReactText = string | number;

const handleOptionClicked = (profileId: string) => {
	navigator.clipboard.writeText(profileId);
	showToast({
		title: tText('modules/user/views/user-overview___success'),
		description: tText('admin/users/views/user-overview___uuid-gekopieerd'),
		type: ToastType.SUCCESS,
	});
};

export const LINK_CSV_COLUMN_ID = 'link';

const getUserDetailLink = (commonUser: AvoUserCommonUser): string =>
	buildLink(AdminConfigManager.getAdminRoute('ADMIN_USER_DETAIL'), { id: commonUser.profileId });

export function renderUserOverviewTableCellReact(
	tableRowCommonUser: AvoUserCommonUser,
	columnId: UserOverviewTableCol,
	info: {
		history: History;
		tableState: UserTableState;
		customFormatDate?: (date: Date | string) => string;
		navigateFilterToOption: (columnId: string) => (tagId: ReactText) => void;
	}
): ReactNode {
	const isBlocked = tableRowCommonUser?.isBlocked;
	// biome-ignore lint/suspicious/noExplicitAny: todo
	const isKeyUser = (tableRowCommonUser as any)?.isKeyUser ?? false;
	// biome-ignore lint/suspicious/noExplicitAny: todo
	const isEvaluator = (tableRowCommonUser as any)?.isEvaluator ?? false;

	switch (columnId) {
		case 'fullName':
			// no user detail for archief yet
			return isAvo() ? (
				<Link to={getUserDetailLink(tableRowCommonUser)}>
					{truncateTableValue(tableRowCommonUser?.fullName)}
				</Link>
			) : (
				truncateTableValue(tableRowCommonUser?.fullName)
			);

		case 'email':
			return truncateTableValue(tableRowCommonUser?.email);

		case 'isBlocked':
			return isBlocked
				? tText('modules/user/helpers/render-user-overview-table-cells___geblokkeerd-ja')
				: tText('modules/user/helpers/render-user-overview-table-cells___geblokkeerd-nee');

		case 'isKeyUser':
			return isKeyUser
				? tText('modules/user/helpers/render-user-overview-table-cells___sleutelgebruiker-ja', {}, [
						HET_ARCHIEF,
					])
				: tText(
						'modules/user/helpers/render-user-overview-table-cells___sleutelgebruiker-nee',
						{},
						[HET_ARCHIEF]
					);

		case 'isEvaluator':
			return isEvaluator
				? tText('modules/user/helpers/render-user-overview-table-cells___beoordelaar-ja', {}, [
						HET_ARCHIEF,
					])
				: tText('modules/user/helpers/render-user-overview-table-cells___beoordelaar-nee', {}, [
						HET_ARCHIEF,
					]);

		case 'blockedAt':
			return formatDateString(tableRowCommonUser?.blockedAt) || '-';

		case 'unblockedAt':
			return formatDateString(tableRowCommonUser?.unblockedAt) || '-';

		case 'isException':
			return tableRowCommonUser?.isException
				? tText('modules/user/helpers/render-user-overview-table-cells___uitzondering-ja', {}, [
						AVO,
					])
				: tText('modules/user/helpers/render-user-overview-table-cells___uitzondering-nee', {}, [
						AVO,
					]);

		case 'organisation':
			return tableRowCommonUser?.organisation?.name || '-';

		case 'createdAt':
			return formatDateString(tableRowCommonUser.createdAt) || '-';

		case 'lastAccessAt': {
			const lastAccessDate = tableRowCommonUser?.lastAccessAt;
			return !isNil(lastAccessDate)
				? info.customFormatDate
					? info.customFormatDate(lastAccessDate)
					: formatDateString(lastAccessDate)
				: '-';
		}
		case 'tempAccess': {
			if (hasTempAccess(tableRowCommonUser?.tempAccess)) {
				return tHtml('admin/users/views/user-overview___tijdelijke-toegang-ja');
			}
			return tHtml('admin/users/views/user-overview___tijdelijke-toegang-nee');
		}
		case 'tempAccessFrom':
			return formatDateString(tableRowCommonUser?.tempAccess?.from) || '-';

		case 'tempAccessUntil':
			return formatDateString(tableRowCommonUser?.tempAccess?.until) || '-';

		case 'idps':
			return (
				idpMapsToTagList(
					Object.keys(tableRowCommonUser?.idps || {}) as Idp[],
					`user_${tableRowCommonUser?.profileId}`,
					info.navigateFilterToOption(columnId)
				) || '-'
			);

		case 'educationLevels': {
			const labels = compact(
				(tableRowCommonUser?.loms ?? [])
					.filter((lom) => lom.lom?.scheme === AvoLomLomSchemeType.structure)
					.map((lom) => lom.lom?.label)
			);
			return stringsToTagList(labels, null, info.navigateFilterToOption(columnId)) || '-';
		}

		case 'subjects': {
			const labels = compact(
				(tableRowCommonUser?.loms ?? [])
					.filter((lom) => lom.lom?.scheme === AvoLomLomSchemeType.subject)
					.map((lom) => lom.lom?.label)
			);
			return stringsToTagList(labels, null, info.navigateFilterToOption(columnId)) || '-';
		}

		case 'educationalOrganisations': {
			const orgs: AvoEducationOrganizationOrganization[] =
				tableRowCommonUser.educationalOrganisations ?? [];
			const tags = orgs.map(
				(org): TagOption => ({
					id: `${org.organisationId}:${org.unitId || '-'}`,
					label: org.organisationLabel || org.unitId || org.organisationId,
				})
			);
			return (
				<TagList
					tags={tags}
					swatches={false}
					onTagClicked={info.navigateFilterToOption(columnId)}
				/>
			);
		}

		case 'userGroup':
			return truncateTableValue(
				tableRowCommonUser.userGroup?.label || tableRowCommonUser.userGroup?.name || '-'
			);

		case 'actions':
			return (
				<ActionsDropdown
					menuItems={[
						{
							id: tableRowCommonUser.profileId || '-',
							label:
								tableRowCommonUser.profileId ||
								tText('admin/users/views/user-overview___geen-uuid'),
							iconEnd: <Icon name={AdminCoreIconName.Copy} />,
						},
					]}
					onOptionClicked={() => handleOptionClicked(tableRowCommonUser.profileId)}
					ariaLabel={tText(
						'modules/user/helpers/render-user-overview-table-cells___acties-voor-gebruiker-user-name',
						{
							userName: tableRowCommonUser?.fullName || '',
						}
					)}
				/>
			);

		default:
			return truncateTableValue(tableRowCommonUser[columnId] || '-');
	}
}

export function renderUserOverviewTableCellText(
	tableRowCommonUser: AvoUserCommonUser,
	columnId: UserOverviewTableCol | typeof LINK_CSV_COLUMN_ID,
	info: {
		tableState: UserTableState;
		customFormatDate?: (date: Date | string) => string;
	}
): string | ReactNode {
	const isBlocked = tableRowCommonUser?.isBlocked;
	// biome-ignore lint/suspicious/noExplicitAny: todo
	const isKeyUser = (tableRowCommonUser as any)?.isKeyUser ?? false;
	// biome-ignore lint/suspicious/noExplicitAny: todo
	const isEvaluator = (tableRowCommonUser as any)?.isEvaluator ?? false;

	switch (columnId) {
		case 'fullName':
			return tableRowCommonUser?.fullName || '';

		case LINK_CSV_COLUMN_ID:
			// The links in the table are relative, but in a csv file they need the domain
			return `${AdminConfigManager.getConfig().env.CLIENT_URL}${getUserDetailLink(tableRowCommonUser)}`;

		case 'email':
			return tableRowCommonUser?.email || '';

		case 'isBlocked':
			return isBlocked
				? tText('modules/user/helpers/render-user-overview-table-cells___geblokkeerd-ja', {}, [AVO])
				: tText('modules/user/helpers/render-user-overview-table-cells___geblokkeerd-nee', {}, [
						AVO,
					]);

		case 'isKeyUser':
			return isKeyUser
				? tText('modules/user/helpers/render-user-overview-table-cells___sleutelgebruiker-ja', {}, [
						HET_ARCHIEF,
					])
				: tText(
						'modules/user/helpers/render-user-overview-table-cells___sleutelgebruiker-nee',
						{},
						[HET_ARCHIEF]
					);

		case 'isEvaluator':
			return isEvaluator
				? tText('modules/user/helpers/render-user-overview-table-cells___beoordelaar-ja', {}, [
						HET_ARCHIEF,
					])
				: tText('modules/user/helpers/render-user-overview-table-cells___beoordelaar-nee', {}, [
						HET_ARCHIEF,
					]);

		case 'blockedAt':
			return formatDateString(tableRowCommonUser?.blockedAt) || '';

		case 'unblockedAt':
			return formatDateString(tableRowCommonUser?.unblockedAt) || '';

		case 'isException':
			return tableRowCommonUser?.isException
				? tText('modules/user/helpers/render-user-overview-table-cells___uitzondering-ja', {}, [
						AVO,
					])
				: tText('modules/user/helpers/render-user-overview-table-cells___uitzondering-nee', {}, [
						AVO,
					]);

		case 'organisation':
			return tableRowCommonUser?.organisation?.name || '';

		case 'createdAt':
			return formatDateString(tableRowCommonUser.createdAt) || '';

		case 'lastAccessAt': {
			const lastAccessDate = tableRowCommonUser?.lastAccessAt;
			return !isNil(lastAccessDate)
				? info.customFormatDate
					? info.customFormatDate(lastAccessDate)
					: formatDateString(lastAccessDate)
				: '';
		}
		case 'tempAccess': {
			if (hasTempAccess(tableRowCommonUser?.tempAccess)) {
				return tHtml('admin/users/views/user-overview___tijdelijke-toegang-ja', {}, [AVO]);
			}
			return tHtml('admin/users/views/user-overview___tijdelijke-toegang-nee', {}, [AVO]);
		}
		case 'tempAccessFrom':
			return formatDateString(tableRowCommonUser?.tempAccess?.from) || '';

		case 'tempAccessUntil':
			return formatDateString(tableRowCommonUser?.tempAccess?.until) || '';

		case 'idps':
			return (Object.keys(tableRowCommonUser?.idps || {}) as Idp[]).join(', ') || '';

		case 'educationLevels': {
			const labels = compact(
				(tableRowCommonUser?.loms ?? [])
					.filter((lom) => lom.lom?.scheme === AvoLomLomSchemeType.structure)
					.map((lom) => lom.lom?.label)
			);
			return labels?.join(', ') || '';
		}

		case 'subjects': {
			const labels = compact(
				(tableRowCommonUser?.loms ?? [])
					.filter((lom) => lom.lom?.scheme === AvoLomLomSchemeType.subject)
					.map((lom) => lom.lom?.label)
			);
			return labels?.join(', ') || '';
		}

		case 'educationalOrganisations': {
			const orgs: AvoEducationOrganizationOrganization[] =
				tableRowCommonUser.educationalOrganisations ?? [];
			return orgs
				.map((org): string => org.organisationLabel || org.unitId || org.organisationId)
				.join(', ');
		}

		case 'userGroup':
			return tableRowCommonUser.userGroup?.label || tableRowCommonUser.userGroup?.name || '';

		case 'actions':
			return '';

		default:
			return tableRowCommonUser[columnId] || '';
	}
}

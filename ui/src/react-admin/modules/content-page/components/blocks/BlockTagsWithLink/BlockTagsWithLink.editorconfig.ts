import { isAvo } from '~shared/helpers/is-avo';
import { tText } from '~shared/helpers/translation-functions';
import { AVO } from '~shared/types';
import type {
	ContentBlockConfig,
	TagsWithLinkBlockComponentState,
	TagsWithLinkBlockState,
} from '../../../types/content-block.types';
import { ContentBlockEditor, ContentBlockType } from '../../../types/content-block.types';

import { BLOCK_FIELD_DEFAULTS, BLOCK_STATE_DEFAULTS, TEXT_FIELD } from '../defaults';

export const INITIAL_TAGS_WITH_LINK_COMPONENTS_STATE = (): TagsWithLinkBlockComponentState[] => [
	{
		label: '',
	},
];

export const INITIAL_TAGS_WITH_LINK_BLOCK_STATE = (): TagsWithLinkBlockState => ({
	...BLOCK_STATE_DEFAULTS(),
	...(isAvo() && { tagStyle: 'PILLS' }),
});

export const TAGS_WITH_LINK_BLOCK_CONFIG = (position = 0): ContentBlockConfig => ({
	position,
	name: tText('admin/content-block/helpers/generators/tags-with-link___tags'),
	type: ContentBlockType.TagsWithLink,
	components: {
		state: INITIAL_TAGS_WITH_LINK_COMPONENTS_STATE(),
		name: tText('admin/content-block/helpers/generators/tag-with-link___tag'),
		fields: {
			label: TEXT_FIELD(
				{
					label: tText('admin/content-block/helpers/generators/tag-with-link___label'),
				},
				tText('admin/content-block/helpers/generators/tag-with-link___label-is-verplicht')
			),
			link: {
				label: tText('admin/content-block/helpers/generators/tag-with-link___link'),
				editorType: ContentBlockEditor.ContentPicker,
				editorProps: {
					allowedTypes: ['CONTENT_PAGE', 'INTERNAL_LINK', 'EXTERNAL_LINK', 'ANCHOR_LINK'],
				},
			},
		},
	},
	block: {
		state: INITIAL_TAGS_WITH_LINK_BLOCK_STATE(),
		fields: {
			...(isAvo() && {
				tagStyle: {
					label: tText('admin/content-block/helpers/generators/tags-with-link___stijl', {}, [AVO]),
					editorType: ContentBlockEditor.Select,
					editorProps: {
						options: [
							{
								label: tText('admin/content-block/helpers/generators/tags-with-link___pills', {}, [
									AVO,
								]),
								value: 'PILLS',
							},
							{
								label: tText('admin/content-block/helpers/generators/tags-with-link___links', {}, [
									AVO,
								]),
								value: 'LINKS',
							},
						],
					},
				},
			}),
			...BLOCK_FIELD_DEFAULTS(),
		},
	},
});

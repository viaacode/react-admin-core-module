import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isAvo } from '~shared/helpers/is-avo';
import {
	INITIAL_TAGS_WITH_LINK_BLOCK_STATE,
	TAGS_WITH_LINK_BLOCK_CONFIG,
} from './BlockTagsWithLink.editorconfig';

vi.mock('~shared/helpers/translation-functions', () => ({
	tText: (key: string) => key,
}));

vi.mock('~shared/helpers/is-avo', () => ({ isAvo: vi.fn() }));

describe('TAGS_WITH_LINK_BLOCK_CONFIG', () => {
	beforeEach(() => {
		vi.mocked(isAvo).mockReset();
	});

	it('lets AvO editors choose between pills and links', () => {
		vi.mocked(isAvo).mockReturnValue(true);

		expect(INITIAL_TAGS_WITH_LINK_BLOCK_STATE().tagStyle).toBe('PILLS');
		expect(TAGS_WITH_LINK_BLOCK_CONFIG().block.fields).toHaveProperty('tagStyle');
	});

	it('does not offer a style on hetarchief', () => {
		vi.mocked(isAvo).mockReturnValue(false);

		expect(INITIAL_TAGS_WITH_LINK_BLOCK_STATE()).not.toHaveProperty('tagStyle');
		expect(TAGS_WITH_LINK_BLOCK_CONFIG().block.fields).not.toHaveProperty('tagStyle');
	});
});

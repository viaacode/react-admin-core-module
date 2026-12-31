import { render } from '@testing-library/react';
import type { ButtonAction } from '@viaa/avo2-components';
import { describe, expect, it, vi } from 'vitest';
import { BlockTagsWithLink } from './BlockTagsWithLink';

vi.mock('~modules/shared/components/SmartLink/SmartLink', () => ({
	SmartLink: ({ className, children }: { className: string; children: string }) => (
		<a href="/" className={className}>
			{children}
		</a>
	),
}));

const LINK_TYPE = 'INTERNAL_LINK' as ButtonAction['type'];

describe('<BlockTagsWithLink />', () => {
	it('adds a class for the chosen style', () => {
		const { container } = render(<BlockTagsWithLink elements={[]} tagStyle="LINKS" />);

		expect(container.firstElementChild?.className).toBe(
			'c-block-tags-with-link c-block-tags-with-link--links'
		);
	});

	it('adds no style class when no style is set, like on hetarchief', () => {
		const { container } = render(<BlockTagsWithLink elements={[]} />);

		expect(container.firstElementChild?.className).toBe('c-block-tags-with-link');
	});

	it('renders a tag with an empty link as a tag without a link', () => {
		const { container } = render(
			<BlockTagsWithLink
				elements={[
					{
						label: 'With link',
						link: { type: LINK_TYPE, value: '/projecten' },
					},
					{ label: 'Empty link', link: { type: LINK_TYPE, value: '' } },
				]}
			/>
		);

		expect(container.querySelector('a')?.textContent).toBe('With link');
		expect(container.querySelector('p.c-block-tags-with-link__term')?.textContent).toBe(
			'Empty link'
		);
	});
});

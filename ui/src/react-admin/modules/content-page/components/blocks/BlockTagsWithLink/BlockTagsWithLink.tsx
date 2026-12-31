import type { ButtonAction } from '@viaa/avo2-components';
import clsx from 'clsx';
import { isNil } from 'es-toolkit';
import { isEmpty } from 'es-toolkit/compat';
import type { FunctionComponent, ReactElement, ReactNode } from 'react';
import { BlockButtons } from '~content-blocks/BlockButtons/BlockButtons';
import type { TagsWithLinkStyle } from '~modules/content-page/types/content-block.types';
import { generateSmartLink, SmartLink } from '~modules/shared/components/SmartLink/SmartLink';
import type { DefaultComponentProps } from '~modules/shared/types/components';

import './BlockTagsWithLink.scss';

export interface BlockTagWithLinkProps {
	label: string;
	link?: ButtonAction;
}

export interface BlockTagsWithLinkProps extends DefaultComponentProps {
	elements: BlockTagWithLinkProps[];
	tagStyle?: TagsWithLinkStyle;
}

export const BlockTagsWithLink: FunctionComponent<BlockTagsWithLinkProps> = ({
	className,
	elements,
	tagStyle,
}): ReactElement => {
	if (tagStyle === 'LINKS') {
		// Same look as the anchor links block
		return (
			<BlockButtons
				className={className}
				elements={elements
					.filter(({ label }) => !isEmpty(label))
					.map(({ label, link }) => ({
						label,
						type: 'underlined-link',
						buttonAction: link as ButtonAction,
					}))}
				hasDividers
				renderLink={generateSmartLink}
			/>
		);
	}

	if (tagStyle === 'PILLS') {
		return (
			<div className={clsx('c-block-tags-with-link', 'c-block-tags-with-link--pills', className)}>
				{elements
					.filter(({ label }) => !isEmpty(label))
					.map(({ label, link }, i) => (
						// The pill is inside the link, since SmartLink only renders the link after hydration
						<SmartLink
							// biome-ignore lint/suspicious/noArrayIndexKey: We don't have a better key at this time
							key={`c-block-tags-with-link-${i}`}
							className="c-block-tags-with-link__link"
							action={link}
						>
							<span className="c-block-tags-with-link__term">{label}</span>
						</SmartLink>
					))}
			</div>
		);
	}

	const renderTag = (link: ButtonAction | undefined, label: string, i: number): ReactElement =>
		!isNil(link) ? (
			<SmartLink
				key={`c-block-tags-with-link-${i}`}
				className="c-block-tags-with-link__term c-block-tags-with-link__link u-background-text-hyperlink"
				action={link}
			>
				{label}
			</SmartLink>
		) : (
			<p
				key={`c-block-tags-with-link-${i}`}
				className="c-block-tags-with-link__term u-background-text-primary"
			>
				{label}
			</p>
		);

	return (
		<div className={clsx('c-block-tags-with-link', className)}>
			{elements.map(
				({ link, label }: BlockTagWithLinkProps, i: number): ReactNode =>
					!isNil(label) && !isEmpty(label) ? renderTag(link, label, i) : null
			)}
		</div>
	);
};

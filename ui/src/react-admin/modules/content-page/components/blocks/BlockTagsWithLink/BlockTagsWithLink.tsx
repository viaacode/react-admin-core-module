import type { ButtonAction } from '@viaa/avo2-components';
import clsx from 'clsx';
import { isNil } from 'es-toolkit';
import { isEmpty } from 'es-toolkit/compat';
import type { FunctionComponent, ReactElement, ReactNode } from 'react';
import type { TagsWithLinkStyle } from '~modules/content-page/types/content-block.types';
import { SmartLink } from '~modules/shared/components/SmartLink/SmartLink';
import type { DefaultComponentProps } from '~modules/shared/types/components';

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
	const renderTag = (link: ButtonAction | undefined, label: string, i: number): ReactElement =>
		// The editor can save a link without a value, eg: when the url is cleared
		link?.value ? (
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
		// The styling lives in the clients, so avo and hetarchief can each have their own look
		<div
			className={clsx(
				'c-block-tags-with-link',
				tagStyle && `c-block-tags-with-link--${tagStyle.toLowerCase()}`,
				className
			)}
		>
			{elements.map(
				({ link, label }: BlockTagWithLinkProps, i: number): ReactNode =>
					!isNil(label) && !isEmpty(label) ? renderTag(link, label, i) : null
			)}
		</div>
	);
};

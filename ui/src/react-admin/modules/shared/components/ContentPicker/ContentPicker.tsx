import type { IconName } from '@viaa/avo2-components';
import { Button, Flex, FlexItem, FormGroup, LinkTarget, TextInput } from '@viaa/avo2-components';

import { debounce, isNull, noop } from 'es-toolkit';
import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { ActionMeta, SingleValue } from 'react-select';
import ReactSelect from 'react-select';
import AsyncSelect from 'react-select/async';
import { showToast } from '~shared/helpers/show-toast';
import { tHtml, tText } from '~shared/helpers/translation-functions';

import { CustomError } from '../../helpers/custom-error';
import type { PickerItem, PickerTypeOption } from '../../types/content-picker';
import FileUpload from '../FileUpload/FileUpload';

import {
	DEFAULT_ALLOWED_TYPES,
	GET_CONTENT_TYPES,
	REACT_SELECT_DEFAULT_OPTIONS,
} from './ContentPicker.const';
import { filterTypes, setInitialItem } from './ContentPicker.helpers';
import './ContentPicker.scss';

import { AvoCoreContentPickerType } from '@viaa/avo2-types';
import { ToastType } from '~core/config/config.types';
import { parseSearchQuery } from './helpers/parse-picker';

export interface ContentPickerProps {
	allowedTypes?: AvoCoreContentPickerType[];
	/**
	 * Type to preselect when the field is still empty. Falls back to the first allowed type.
	 * Ignored once `value` holds a type of its own.
	 */
	defaultType?: AvoCoreContentPickerType;
	value: PickerItem | undefined | null;
	onChange: (value: PickerItem | null) => void;
	placeholder?: string;
	hideTypeDropdown?: boolean;
	hideTargetSwitch?: boolean;
	errors?: string | string[];
	/**
	 * Restrict IE_OBJECT results to these dcterms formats, eg. to offer AV objects only.
	 * Ignored by the other picker types. See IE_OBJECT_AV_FORMATS.
	 */
	ieObjectFormats?: string[];
	/**
	 * Restrict ASSIGNMENT results to assignments made by the editors of meemoo, that have no deadline.
	 * Ignored by the other picker types. An assignment that is already selected stays selected.
	 */
	onlyEditorialAssignmentsWithoutDeadline?: boolean;
}

export const ContentPicker: FunctionComponent<ContentPickerProps> = ({
	allowedTypes = DEFAULT_ALLOWED_TYPES,
	defaultType,
	value,
	onChange,
	placeholder = tText('admin/shared/components/content-picker/content-picker___selecteer-een-item'),
	hideTypeDropdown = false,
	hideTargetSwitch = false,
	errors = [],
	ieObjectFormats,
	onlyEditorialAssignmentsWithoutDeadline,
}) => {
	const [testInput, setTestInput] = useState<string>('');

	// filter available options for the type picker
	const typeOptions = filterTypes(GET_CONTENT_TYPES(), allowedTypes as AvoCoreContentPickerType[]);

	// apply initial type from `value`, then the caller's preferred type, else the first available one
	const currentTypeObject = typeOptions.find((type) => type.value === value?.type);
	const defaultTypeObject = typeOptions.find((type) => type.value === defaultType);
	const [selectedType, setSelectedType] = useState<PickerTypeOption>(
		currentTypeObject || defaultTypeObject || typeOptions[0]
	);

	// available options for the item picker.
	const [itemOptions, setItemOptions] = useState<PickerItem[]>([]);

	// selected option, keep track of whether initial item from `initialValue` has been applied
	const [selectedItem, setSelectedItem] = useState<PickerItem | null>(null);
	const [hasAppliedInitialItem, setHasAppliedInitialItem] = useState<boolean>(false);

	const [isTargetSelf, setIsTargetSelf] = useState<boolean>(
		(value?.target || LinkTarget.Self) === LinkTarget.Self
	);

	// inflate item picker
	const fetchPickerOptions = useCallback(
		async (keyword: string | null): Promise<PickerItem[]> => {
			try {
				if (!selectedType?.fetch) {
					return []; // Search query and external link don't have a fetch function
				}
				let items: PickerItem[] = await selectedType.fetch(
					keyword,
					20,
					selectedType.value as AvoCoreContentPickerType,
					ieObjectFormats,
					onlyEditorialAssignmentsWithoutDeadline
				);

				if (!hasAppliedInitialItem && value) {
					items = [
						{
							label: value?.label || '',
							type: value?.type as AvoCoreContentPickerType,
							value: value?.value || '',
							dctermsFormat: value?.dctermsFormat,
						},
						...items.filter((item: PickerItem) => item.label !== value?.label),
					];
				}

				setItemOptions(items);
				if (keyword?.length && (items[0]?.value || null) === keyword) {
					// biome-ignore lint/suspicious/noExplicitAny: todo
					setSelectedItem(items[0] as any);
				}
				return items;
			} catch (err) {
				console.error(
					new CustomError('[Content Picker] - Failed to inflate.', err, {
						keyword,
						selectedType,
					})
				);
				showToast({
					title: tText('modules/admin/shared/components/content-picker/content-picker___error'),
					description: tText(
						'modules/admin/shared/components/content-picker/content-picker___het-ophalen-van-de-opties-is-mislukt'
					),
					type: ToastType.ERROR,
				});
				return [];
			}
		},
		[
			selectedType,
			hasAppliedInitialItem,
			value,
			ieObjectFormats,
			onlyEditorialAssignmentsWithoutDeadline,
		]
	);

	// Wait until the user stops typing, to avoid firing a search request for every keystroke
	const fetchPickerOptionsDebounced = useMemo(
		() =>
			debounce((keyword: string, callback: (options: PickerItem[]) => void) => {
				fetchPickerOptions(keyword).then(callback);
			}, 600),
		[fetchPickerOptions]
	);

	useEffect(() => {
		return () => fetchPickerOptionsDebounced.cancel();
	}, [fetchPickerOptionsDebounced]);

	// when selecting a type, reset `selectedItem` and retrieve new item options
	useEffect(() => {
		fetchPickerOptions(null);
	}, [fetchPickerOptions]);

	// during the first update of `itemOptions`, set the initial value of the item picker
	useEffect(() => {
		if (itemOptions.length && !hasAppliedInitialItem) {
			setSelectedItem(setInitialItem(itemOptions, value || undefined) || null);
			setHasAppliedInitialItem(true);
		}
	}, [itemOptions, hasAppliedInitialItem, value]);

	// Follow the `value` prop when it is changed from the outside, eg: when an entry is deleted from
	// a repeated field, the values of the pickers after the deleted one shift up one position.
	// Without this the picker would keep rendering the item it was initialised with.
	useEffect(() => {
		if (!hasAppliedInitialItem) {
			return; // The effect above is still responsible for applying the initial item
		}
		setSelectedItem((currentSelectedItem: PickerItem | null) => {
			if ((currentSelectedItem?.value || null) === (value?.value || null)) {
				return currentSelectedItem; // Already in sync, most likely this component reported the change itself
			}
			if (!value?.value) {
				return null;
			}
			// Prefer the fetched option, since it is guaranteed to have an up to date label
			return (
				setInitialItem(itemOptions, value) || {
					label: value.label || '',
					type: value.type,
					value: value.value,
				}
			);
		});
	}, [value, itemOptions, hasAppliedInitialItem]);

	// events
	const onSelectType = async (selected: SingleValue<PickerTypeOption>) => {
		if (selectedType !== selected) {
			const selectedOption = selected as PickerTypeOption;
			setSelectedType(selectedOption);
			setSelectedItem(null);
			propertyChanged('selectedItem', null);
		}
	};

	const onSelectItem = (selectedItem: SingleValue<PickerItem>, event?: ActionMeta<PickerItem>) => {
		// reset `selectedItem` when clearing item picker
		if (event?.action === 'clear') {
			propertyChanged('selectedItem', null);
			setSelectedItem(null);
			return null;
		}

		const value = selectedItem?.value || null;

		// if value of selected item is `null`, throw error
		if (!value) {
			propertyChanged('value', null);
			setSelectedItem(null);
			console.error(
				new CustomError('[Content Picker] - Selected item has no value.', null, {
					selectedItem,
				})
			);
			showToast({
				title: tText('modules/admin/shared/components/content-picker/content-picker___error'),
				description: tText(
					'admin/shared/components/content-picker/content-picker___voor-deze-content-pagina-is-geen-pad-geconfigureerd'
				),
				type: ToastType.ERROR,
			});
			return null;
		}

		propertyChanged('selectedItem', selectedItem);

		// update `selectedItem`
		setSelectedItem(selectedItem);
	};

	const propertyChanged = (
		prop: 'type' | 'selectedItem' | 'value' | 'target' | 'label',
		propValue: AvoCoreContentPickerType | PickerItem | string | number | null | LinkTarget
	) => {
		let newType: AvoCoreContentPickerType;
		if (prop === 'type') {
			newType = propValue as AvoCoreContentPickerType;
		} else {
			newType = selectedType.value;
		}

		let newValue: string | null;
		let newLabel: string | undefined;
		let newDctermsFormat: string | undefined;
		if (prop === 'value') {
			newValue = propValue as string | null;
		} else if (prop === 'selectedItem') {
			newValue = (propValue as PickerItem)?.value || null;
			newLabel = (propValue as PickerItem)?.label;
			newDctermsFormat = (propValue as PickerItem)?.dctermsFormat;
		} else if (selectedType.picker === 'TEXT_INPUT') {
			newValue = value?.value || '';
		} else if (selectedType.picker === 'SELECT' && selectedItem) {
			newLabel = selectedItem?.label;
			newValue = selectedItem?.value;
			newDctermsFormat = selectedItem?.dctermsFormat;
		} else {
			newValue = null;
		}
		if (newType === 'SEARCH_QUERY' && newValue) {
			newValue = parseSearchQuery(newValue) || newValue;
		}

		let newTarget: LinkTarget;
		if (prop === 'target') {
			newTarget = propValue as LinkTarget;
		} else if (newType === 'FILE') {
			newTarget = LinkTarget.Blank;
			newLabel = newValue?.split('/').pop() || undefined;
		} else {
			newTarget = isTargetSelf ? LinkTarget.Self : LinkTarget.Blank;
		}

		if (isNull(newValue)) {
			onChange(null);
		} else {
			onChange({
				type: newType,
				value: newValue,
				target: newTarget,
				label: newLabel,
				dctermsFormat:
					newType === AvoCoreContentPickerType.IE_OBJECT ? newDctermsFormat : undefined,
			});
		}
	};

	// render controls
	const renderTypePicker = () => {
		if (hideTypeDropdown) {
			return null;
		}
		return (
			<FlexItem shrink>
				<ReactSelect
					{...REACT_SELECT_DEFAULT_OPTIONS}
					id="content-picker-type"
					placeholder={tText('admin/shared/components/content-picker/content-picker___type')}
					aria-label={tText(
						'admin/shared/components/content-picker/content-picker___selecteer-een-type'
					)}
					options={typeOptions}
					onChange={onSelectType}
					value={selectedType}
					isSearchable={false}
					isOptionDisabled={(option: PickerTypeOption) => !!option.disabled}
					noOptionsMessage={() =>
						tHtml('admin/shared/components/content-picker/content-picker___geen-types')
					}
				/>
			</FlexItem>
		);
	};

	const renderItemControl = () => {
		if (!selectedType) {
			return null;
		}

		switch (selectedType.picker) {
			case 'SELECT':
				return <FlexItem>{renderItemPicker()}</FlexItem>;
			case 'TEXT_INPUT':
				return (
					<FlexItem>
						<TextInput
							value={value?.value || ''}
							onChange={(value: string) => propertyChanged('value', value)}
							placeholder={selectedType.placeholder}
						/>
					</FlexItem>
				);
			case 'FILE_UPLOAD':
				return (
					<FlexItem>
						<TextInput value={testInput} onChange={(val) => setTestInput(val)} />
						{renderFileUploadPicker()}
					</FlexItem>
				);
			default:
				return null;
		}
	};

	const renderItemPicker = () => (
		<AsyncSelect
			{...REACT_SELECT_DEFAULT_OPTIONS}
			id="content-picker-item"
			placeholder={placeholder}
			aria-label={placeholder}
			loadOptions={fetchPickerOptionsDebounced}
			onChange={onSelectItem}
			onFocus={() => fetchPickerOptions(null)}
			value={selectedItem}
			// biome-ignore lint/suspicious/noExplicitAny: todo
			defaultOptions={itemOptions as any} // TODO: type
			isClearable
			noOptionsMessage={() =>
				tHtml('admin/shared/components/content-picker/content-picker___geen-resultaten')
			}
			loadingMessage={() => tHtml('admin/shared/components/content-picker/content-picker___laden')}
		/>
	);

	const renderFileUploadPicker = () => {
		return (
			<FileUpload
				// biome-ignore lint/suspicious/noExplicitAny: todo
				assetType={'CONTENT_BLOCK_FILE' as any}
				ownerId=""
				urls={[value?.value || '']}
				allowMulti={false}
				showDeleteButton
				onChange={(urls: string[]) => {
					propertyChanged('value', urls[0]);
				}}
				allowedTypes={[]}
				onDeleteFile={noop} // images will be deleted from the assets service when the user saves the content page
			/>
		);
	};

	const renderLinkTargetControl = () => {
		if (hideTargetSwitch) {
			return null;
		}

		return (
			<FlexItem shrink>
				<Button
					size="large"
					type={'borderless'}
					icon={isTargetSelf ? ('arrowDownCircle' as IconName) : ('externalLink' as IconName)}
					title={
						isTargetSelf
							? tText(
									'admin/shared/components/content-picker/content-picker___open-de-link-in-hetzelfde-tablad'
								)
							: tText(
									'admin/shared/components/content-picker/content-picker___open-de-link-in-een-nieuw-tabblad'
								)
					}
					onClick={() => {
						setIsTargetSelf(!isTargetSelf);
						propertyChanged('target', isTargetSelf ? LinkTarget.Blank : LinkTarget.Self);
					}}
					disabled={!(selectedType?.picker === 'TEXT_INPUT' ? value?.value : selectedItem)}
				/>
			</FlexItem>
		);
	};

	// render content picker
	return (
		<FormGroup error={errors} className="c-content-picker">
			<Flex spaced="regular">
				{renderTypePicker()}
				{renderItemControl()}
				{renderLinkTargetControl()}
			</Flex>
		</FormGroup>
	);
};

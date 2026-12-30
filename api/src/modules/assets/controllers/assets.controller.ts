import path from 'node:path';
import {
	BadRequestException,
	Body,
	Controller,
	Delete,
	ForbiddenException,
	forwardRef,
	Inject,
	InternalServerErrorException,
	Logger,
	NotFoundException,
	Post,
	UploadedFile,
	UseGuards,
	UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
	AvoFileUploadAssetType,
	type AvoFileUploadUploadAssetInfo,
	PermissionName,
} from '@viaa/avo2-types';
import sharp from 'sharp';
import { DataService } from '../../data';
import { SessionUser } from '../../shared/decorators/user.decorator';
import {
	DeleteContentAssetDocument,
	type DeleteContentAssetMutation,
	type DeleteContentAssetMutationVariables,
	GetContentAssetOwnerIdDocument,
	type GetContentAssetOwnerIdQuery,
	type GetContentAssetOwnerIdQueryVariables,
} from '../../shared/generated/graphql-db-types-hetarchief';
import { LoggedInGuard } from '../../shared/guards/logged-in.guard';
import { addPrefix } from '../../shared/helpers/add-route-prefix';
import { TranslationsService } from '../../translations';
import type { SessionUserEntity } from '../../users/classes/session-user';
import { OPTIMIZE_INTO_WEBP_FORMATS, SVG_MIME_TYPE, VALID_MIME_TYPES } from '../assets.consts';
import { DeleteAssetDto } from '../dto/assets.dto';
import { AssetsService } from '../services/assets.service';

// TODO use this assets service also for the HetArchief site instead of the hetarchief own assets service
// Advantages:
// Content page service can handle assets as well
// Uploaded assets are also tracked in the database in the app_content_assets table
@UseGuards(LoggedInGuard)
@ApiTags('Assets')
@Controller(addPrefix(process, 'assets'))
// No permission decorators: assets are also uploaded by users that cannot edit content pages
// eg: profile avatars, bundle covers, og images. Deleting an asset checks the ownership of the asset itself
export class AssetsController {
	private logger: Logger = new Logger(AssetsController.name, { timestamp: true });

	constructor(
		private assetsService: AssetsService,
		private translationsService: TranslationsService,
		@Inject(forwardRef(() => DataService)) protected dataService: DataService
	) {}

	/**
	 * Upload a file to the asset server and track it in the asset table in graphql
	 */
	@Post('upload')
	@UseInterceptors(FileInterceptor('content'))
	@ApiOperation({
		description: 'Upload a file and get back a url',
	})
	@ApiConsumes('multipart/form-data')
	@ApiBody({
		schema: {
			type: 'object',
			properties: {
				file: {
					type: 'string',
					format: 'binary',
				},
			},
		},
	})
	@UseGuards(LoggedInGuard)
	async uploadAsset(
		// biome-ignore lint/suspicious/noExplicitAny: todo
		@UploadedFile() file: any & { originalname: string; mimetype: string },
		@Body() uploadAssetInfo: AvoFileUploadUploadAssetInfo,
		@SessionUser() sessionUser: SessionUserEntity
	): Promise<{ url: string }> {
		if (!file) {
			throw new BadRequestException(
				this.translationsService.tText(
					'modules/assets/controllers/assets___the-request-should-contain-a-file-to-upload',
					{},
					sessionUser.getLanguage()
				)
			);
		}
		if (!this.isValidFileType(file)) {
			throw new BadRequestException({
				message: 'Invalid file extension',
				additionalInfo: { mimetype: file.mimetype, filename: file.originalname },
			});
		}
		if (this.isSvg(file) && !this.isContentEditor(sessionUser)) {
			throw new ForbiddenException('Only content editors can upload svg files');
		}

		try {
			let optimizedFile = file;
			if (OPTIMIZE_INTO_WEBP_FORMATS.includes(file.mimetype)) {
				optimizedFile = {
					...file,
					buffer: await sharp(file.buffer, {
						animated: file.mimetype === 'image/gif',
						// settings limit to false so larger gifs don't throw an error
						limitInputPixels: false,
					})
						.webp({})
						.toBuffer(),
					originalname: `${path.parse(file.originalname).name}.webp`,
					mimetype: 'image/webp',
				};
			}
			const url = await this.assetsService.uploadAndTrack(
				uploadAssetInfo.type || AvoFileUploadAssetType.CONTENT_PAGE_IMAGE,
				optimizedFile,
				uploadAssetInfo.ownerId
			);
			return { url };
		} catch (err) {
			const error = {
				message: 'Failed to upload file to asset server',
				innerException: err,
				additionalInfo: {
					file: {
						...file,
						buffer: '<<omitted>>',
					},
				},
			};
			this.logger.error(JSON.stringify(error));
			throw new InternalServerErrorException(error);
		}
	}

	// /**
	//  * Duplicate asset entry and keep a record of the duplicate in graphql
	//  * @param url
	//  * @param ownerId
	//  */
	// async duplicate(url: string, ownerId: string): Promise<string> {
	// 	const assetInfo = await this.info(url);
	// 	return this.assetsService.copyAndTrack(
	// 		assetInfo.content_asset_type_id as AvoFileUploadAssetType,
	// 		url,
	// 		ownerId
	// 	);
	// }

	/**
	 * The mimetype is sent by the browser, but the asset server uses the type that belongs to the file extension.
	 * So both have to be valid
	 */
	isValidFileType(file: { mimetype: string; originalname: string }): boolean {
		return (
			VALID_MIME_TYPES.includes(file.mimetype) &&
			VALID_MIME_TYPES.includes(this.getStoredMimeType(file))
		);
	}

	private getStoredMimeType(file: { mimetype: string; originalname: string }): string {
		if (OPTIMIZE_INTO_WEBP_FORMATS.includes(file.mimetype)) {
			// These files are converted and get a new extension, so the original extension is not used. eg: photo.jfif
			return 'image/webp';
		}
		return AssetsService.getMimeTypeForKey(file.originalname);
	}

	private isSvg(file: { mimetype: string; originalname: string }): boolean {
		return [file.mimetype, this.getStoredMimeType(file)].includes(SVG_MIME_TYPE);
	}

	private isContentEditor(user: SessionUserEntity): boolean {
		return (
			user.has(PermissionName.EDIT_ANY_CONTENT_PAGES) ||
			user.has(PermissionName.EDIT_OWN_CONTENT_PAGES)
		);
	}

	async info(url: string): Promise<GetContentAssetOwnerIdQuery['app_content_assets'][0]> {
		try {
			const response = await this.dataService.execute<
				GetContentAssetOwnerIdQuery,
				GetContentAssetOwnerIdQueryVariables
			>(GetContentAssetOwnerIdDocument, {
				url,
			});
			return response.app_content_assets?.[0];
		} catch (err) {
			throw new InternalServerErrorException({
				message: 'Failed to fetch asset info from the graphql database',
				innerException: err,
				additionalInfo: { url },
			});
		}
	}

	/**
	 * Delete a file from the asset server and remove it from the asset table in graphql
	 */
	@Delete('delete')
	@UseGuards(LoggedInGuard)
	async deleteAsset(
		@Body() deleteAssetDto: DeleteAssetDto,
		@SessionUser() user: SessionUserEntity
	): Promise<{ status: 'deleted' }> {
		try {
			if (!(await this.hasPermissionToDeleteAsset(deleteAssetDto.url, user))) {
				throw new ForbiddenException('You are not allowed to delete this file');
			}
			await this.assetsService.delete(deleteAssetDto.url);
			await this.dataService.execute<
				DeleteContentAssetMutation,
				DeleteContentAssetMutationVariables
			>(DeleteContentAssetDocument, { url: deleteAssetDto.url });
			return { status: 'deleted' };
		} catch (err) {
			if (err instanceof ForbiddenException || err instanceof NotFoundException) {
				throw err;
			}
			const error = new InternalServerErrorException({
				message: 'Failed to delete asset file',
				innerException: err,
				additionalInfo: {
					body: deleteAssetDto,
				},
			});
			this.logger.error(error);
			throw error;
		}
	}

	private async hasPermissionToDeleteAsset(url: string, @SessionUser() user: SessionUserEntity) {
		const assetInfo = await this.info(url);
		const userPermissions = user.getUser().permissions;
		if (!assetInfo) {
			throw new NotFoundException('The requested file was not found in the avo database');
		}
		if (assetInfo.owner_id === user.getProfileId()) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.BUNDLE_COVER &&
			(userPermissions.includes(PermissionName.EDIT_OWN_BUNDLES) ||
				userPermissions.includes(PermissionName.EDIT_ANY_BUNDLES))
		) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.COLLECTION_COVER &&
			(userPermissions.includes(PermissionName.EDIT_OWN_COLLECTIONS) ||
				userPermissions.includes(PermissionName.EDIT_ANY_COLLECTIONS))
		) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.BUNDLE_OG_IMAGE &&
			(userPermissions.includes(PermissionName.EDIT_OWN_BUNDLES) ||
				userPermissions.includes(PermissionName.EDIT_ANY_BUNDLES))
		) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.COLLECTION_OG_IMAGE &&
			(userPermissions.includes(PermissionName.EDIT_OWN_COLLECTIONS) ||
				userPermissions.includes(PermissionName.EDIT_ANY_COLLECTIONS))
		) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.ASSIGNMENT_OG_IMAGE &&
			(userPermissions.includes(PermissionName.EDIT_OWN_ASSIGNMENTS) ||
				userPermissions.includes(PermissionName.EDIT_ANY_ASSIGNMENTS))
		) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.ITEM_OG_IMAGE &&
			userPermissions.includes(PermissionName.VIEW_ITEMS_OVERVIEW)
		) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.CONTENT_PAGE_OG_IMAGE &&
			(userPermissions.includes(PermissionName.EDIT_ANY_CONTENT_PAGES) ||
				userPermissions.includes(PermissionName.EDIT_OWN_CONTENT_PAGES))
		) {
			return true;
		}
		if (
			[
				AvoFileUploadAssetType.CONTENT_PAGE_COVER,
				AvoFileUploadAssetType.CONTENT_PAGE_IMAGE,
				AvoFileUploadAssetType.CONTENT_BLOCK_FILE,
				AvoFileUploadAssetType.CONTENT_BLOCK_IMAGE,
				AvoFileUploadAssetType.CONTENT_PAGE_DESCRIPTION_IMAGE,
			].includes(assetInfo.content_asset_type_id as AvoFileUploadAssetType) &&
			(userPermissions.includes(PermissionName.EDIT_OWN_CONTENT_PAGES) ||
				userPermissions.includes(PermissionName.EDIT_ANY_CONTENT_PAGES))
		) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.ASSIGNMENT_DESCRIPTION_IMAGE &&
			(userPermissions.includes(PermissionName.EDIT_OWN_ASSIGNMENTS) ||
				userPermissions.includes(PermissionName.EDIT_ANY_ASSIGNMENTS))
		) {
			return true;
		}
		if (
			assetInfo.content_asset_type_id === AvoFileUploadAssetType.INTERACTIVE_TOUR_IMAGE &&
			userPermissions.includes(PermissionName.EDIT_INTERACTIVE_TOURS)
		) {
			return true;
		}
		if (
			[AvoFileUploadAssetType.ITEM_SUBTITLE, AvoFileUploadAssetType.ITEM_NOTE_IMAGE].includes(
				assetInfo.content_asset_type_id as AvoFileUploadAssetType
			) &&
			userPermissions.includes(PermissionName.VIEW_ITEMS_OVERVIEW)
		) {
			return true;
		}
		if (
			[AvoFileUploadAssetType.KLASCEMENT_VIDEO_IMAGE].includes(
				assetInfo.content_asset_type_id as AvoFileUploadAssetType
			) &&
			(userPermissions.includes(PermissionName.PUBLISH_COLLECTION_TO_KLASCEMENT) ||
				userPermissions.includes(PermissionName.PUBLISH_ASSIGNMENT_TO_KLASCEMENT))
		) {
			return true;
		}
		return false;
	}
}

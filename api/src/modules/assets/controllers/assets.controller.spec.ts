import { Test, type TestingModule } from '@nestjs/testing';
import {
	AvoCoreDatabaseType,
	AvoFileUploadAssetType,
	type AvoFileUploadUploadAssetInfo,
} from '@viaa/avo2-types';
import { type MockInstance, vi } from 'vitest';
import { getMockUserAvo } from '../../../mock-user';
import { DataService } from '../../data/services/data.service';
import { mockTranslationsService } from '../../shared/helpers/mockTranslationsService';
import { Locale, TranslationsService } from '../../translations';
import { SessionUserEntity } from '../../users/classes/session-user';
import { AssetsService } from '../services/assets.service';
import { AssetsController } from './assets.controller';

const mockAssetsService: Partial<Record<keyof AssetsService, MockInstance>> = {
	uploadAndTrack: vi.fn(),
	delete: vi.fn(),
};

const mockDataService: Partial<Record<keyof DataService, MockInstance>> = {
	execute: vi.fn(),
};

const mockUploadUrl = 'http//my-s3-bucket.com/my-asset.png';

describe('AssetsController', () => {
	let assetsController: AssetsController;

	beforeEach(async () => {
		vi.stubEnv('DATABASE_APPLICATION_TYPE', AvoCoreDatabaseType.avo);
		const module: TestingModule = await Test.createTestingModule({
			controllers: [AssetsController],
			imports: [],
			providers: [
				{
					provide: AssetsService,
					useValue: mockAssetsService,
				},
				{
					provide: TranslationsService,
					useValue: mockTranslationsService,
				},
				{
					provide: DataService,
					useValue: mockDataService,
				},
			],
		}).compile();

		assetsController = module.get<AssetsController>(AssetsController);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('should be defined', () => {
		expect(assetsController).toBeDefined();
	});

	describe('uploadAsset', () => {
		it('should return the asset url', async () => {
			mockAssetsService.uploadAndTrack.mockResolvedValueOnce(mockUploadUrl);

			const response = await assetsController.uploadAsset(
				{ originalname: 'my-asset.svg', mimetype: 'image/svg+xml' },
				{} as AvoFileUploadUploadAssetInfo,
				// biome-ignore lint/suspicious/noExplicitAny: tests
				{ getLanguage: () => Locale.Nl } as any
			);

			expect(response).toEqual({
				url: mockUploadUrl,
			});
		});
	});

	describe('deleteAsset', () => {
		describe('errors', () => {
			const otherUsersAsset = {
				owner_id: 'other-profile-id',
				content_asset_type_id: AvoFileUploadAssetType.PROFILE_AVATAR,
			};
			const deleteAsset = () =>
				assetsController.deleteAsset(
					{ url: mockUploadUrl },
					new SessionUserEntity(getMockUserAvo())
				);

			afterEach(() => {
				mockAssetsService.delete.mockClear();
			});

			// Not a 401, since the client reloads the page for those
			it('should return a 403 when the user is not allowed to delete the asset', async () => {
				mockDataService.execute.mockResolvedValueOnce({ app_content_assets: [otherUsersAsset] });

				await expect(deleteAsset()).rejects.toMatchObject({ status: 403 });
				expect(mockAssetsService.delete).not.toHaveBeenCalled();
			});

			it('should return a 404 when the asset does not exist', async () => {
				mockDataService.execute.mockResolvedValueOnce({ app_content_assets: [] });

				await expect(deleteAsset()).rejects.toMatchObject({ status: 404 });
				expect(mockAssetsService.delete).not.toHaveBeenCalled();
			});

			it('should return a 500 when the asset info cannot be fetched', async () => {
				mockDataService.execute.mockRejectedValueOnce(new Error('database error'));

				await expect(deleteAsset()).rejects.toMatchObject({
					status: 500,
					message: 'Failed to delete asset file',
				});
				expect(mockAssetsService.delete).not.toHaveBeenCalled();
			});

			it('should return a 500 when the file cannot be deleted from s3', async () => {
				mockDataService.execute.mockResolvedValueOnce({
					app_content_assets: [{ ...otherUsersAsset, owner_id: getMockUserAvo().profile.id }],
				});
				mockAssetsService.delete.mockRejectedValueOnce(new Error('s3 error'));

				await expect(deleteAsset()).rejects.toMatchObject({
					status: 500,
					message: 'Failed to delete asset file',
				});
			});
		});

		it('should delete asset from s3', async () => {
			const mockUser = getMockUserAvo();
			mockDataService.execute.mockResolvedValueOnce({
				app_content_assets: [
					{
						owner_id: mockUser.profile.id,
						content_asset_type_id: AvoFileUploadAssetType.CONTENT_PAGE_IMAGE,
					},
				],
			});

			const response = await assetsController.deleteAsset(
				{
					url: mockUploadUrl,
				},
				new SessionUserEntity(mockUser)
			);

			expect(response).toEqual({ status: 'deleted' });
			expect(mockAssetsService.delete).toHaveBeenCalledTimes(1);
			expect(mockAssetsService.delete).toHaveBeenCalledWith(mockUploadUrl);
		});
	});
});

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

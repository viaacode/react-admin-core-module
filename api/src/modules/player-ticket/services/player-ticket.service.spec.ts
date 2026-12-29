import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Test, type TestingModule } from '@nestjs/testing';
import { type Cache } from 'cache-manager';
import { addHours } from 'date-fns';
import nock from 'nock';
import { type MockInstance, vi } from 'vitest';

import { DataService } from '../../data';
import {
	GetFileByByIdQuery,
	type GetThumbnailUrlByIdQuery,
} from '../../shared/generated/graphql-db-types-hetarchief';
import { TestingLogger } from '../../shared/logging/test-logger';
import { type PlayerTicket, type PlayerTicketServiceOptions } from '../player-ticket.types';

import { PlayerTicketService } from './player-ticket.service';

const FAKE_TICKET_SERVICE_URL = 'http://ticketservice';
const FAKE_MEDIA_SERVICE_URL = 'http://mediaservice';
const FAKE_HOST = 'http://localhost';
const FAKE_PUBLIC_IP = '1.2.3.4';

// The real helper sends a request to api.ipify.org
vi.mock('../../shared/helpers/public-ip', () => ({
	getPublicIpV4: async () => FAKE_PUBLIC_IP,
}));

const mockDataService = {
	execute: vi.fn(),
};

const mockCacheManager: Partial<Record<keyof Cache, MockInstance>> = {
	wrap: vi.fn(),
};

const mockPlayerTicket: PlayerTicket = {
	jwt: 'secret-jwt-token',
	context: {
		app: 'hetarchief.be',
		name: 'TESTBEELD/keyframes_all',
		referer: 'http://localhost:3200',
		ip: '',
		fragment: null,
		expiration: addHours(new Date(), 4).toISOString(),
		aud: '',
		exp: Date.now() + 5000000,
		sub: '',
	},
};

// Mock the ticket service, it only responds when the request body matches
const mockTicketServiceRequest = (
	path: string,
	expectedBody: PlayerTicketServiceOptions,
	response: PlayerTicket = mockPlayerTicket
) =>
	nock(FAKE_TICKET_SERVICE_URL)
		.post(path, { ...expectedBody })
		.reply(200, response);

describe('PlayerTicketService', () => {
	let playerTicketService: PlayerTicketService;

	beforeEach(async () => {
		process.env.TICKET_SERVICE_URL = FAKE_TICKET_SERVICE_URL;
		process.env.MEDIA_SERVICE_URL = FAKE_MEDIA_SERVICE_URL;
		process.env.HOST = FAKE_HOST;

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				PlayerTicketService,
				{
					provide: DataService,
					useValue: mockDataService,
				},
				{
					provide: CACHE_MANAGER,
					useValue: mockCacheManager,
				},
			],
		})
			.setLogger(new TestingLogger())
			.compile();

		playerTicketService = module.get<PlayerTicketService>(PlayerTicketService);
	});

	afterEach(() => {
		mockDataService.execute.mockRestore();
		nock.cleanAll();
	});

	it('services should be defined', () => {
		expect(playerTicketService).toBeDefined();
	});

	describe('getPlayableUrl', () => {
		it('returns a playable url', async () => {
			mockTicketServiceRequest('/vrt/item-1', {
				app: 'hetarchief.be',
				client: '',
				referer: 'referer',
				maxage: 14401,
			});
			const url = await playerTicketService.getPlayableUrl('vrt/item-1', {
				referer: 'referer',
				ip: '',
			});
			expect(url).toEqual(`${FAKE_MEDIA_SERVICE_URL}/vrt/item-1?token=${mockPlayerTicket.jwt}`);
		});

		it('uses the fallback referer if none was set', async () => {
			mockTicketServiceRequest('/vrt/item-1', {
				app: 'hetarchief.be',
				client: '',
				referer: FAKE_HOST,
				maxage: 14401,
			});
			const url = await playerTicketService.getPlayableUrl('vrt/item-1', {
				referer: undefined,
				ip: '',
			});
			expect(url).toEqual(`${FAKE_MEDIA_SERVICE_URL}/vrt/item-1?token=${mockPlayerTicket.jwt}`);
		});
	});

	describe('getBrowseUrl', () => {
		it('returns the browseUrl for an item', async () => {
			const mockData: GetFileByByIdQuery = {
				graph_file: [
					{
						premis_stored_at: 'vrt/item-1',
						isRootOf: [
							{
								includes: [
									{
										representation: {
											represents: { dctermsFormat: [{ dcterms_format: 'video' }] },
										},
									},
								],
							},
						],
						hasMediaFragment: [],
					},
				],
			};
			mockDataService.execute.mockResolvedValueOnce(mockData);
			const info = await playerTicketService.getBrowseUrlAndType('vrt-id');
			expect(info.browsePath).toEqual('vrt/item-1');
		});

		it('returns the browseUrl and start and end time for an item', async () => {
			const mockData: GetFileByByIdQuery = {
				graph_file: [
					{
						premis_stored_at: 'vrt/item-1',
						isRootOf: [
							{
								includes: [
									{
										representation: {
											represents: { dctermsFormat: [{ dcterms_format: 'video' }] },
										},
									},
								],
							},
						],
						hasMediaFragment: [
							{
								id: 'sibling-fragment-representation',
								schema_start_time: '00:40:00.000',
								schema_end_time: '00:45:00.000',
							},
							{
								id: 'fragment-representation',
								schema_start_time: '00:20:00.400',
								schema_end_time: '00:33:00.000',
							},
						],
					},
				],
			};
			mockDataService.execute.mockResolvedValueOnce(mockData);
			const info = await playerTicketService.getBrowseUrlAndType(
				'vrt-id',
				'fragment-representation'
			);
			expect(info.browsePath).toEqual('vrt/item-1');
			expect(info.type).toEqual('video');
			// The window of the requested fragment, not the first one in the list. ARC-4185
			expect(info.startTime).toEqual(1200);
			expect(info.endTime).toEqual(1980);
		});

		it('returns no start and end time when no representation id is passed', async () => {
			const mockData: GetFileByByIdQuery = {
				graph_file: [
					{
						premis_stored_at: 'vrt/item-1',
						isRootOf: [],
						hasMediaFragment: [
							{
								id: 'fragment-representation',
								schema_start_time: '00:20:00.000',
								schema_end_time: '00:33:00.000',
							},
						],
					},
				],
			};
			mockDataService.execute.mockResolvedValueOnce(mockData);
			const info = await playerTicketService.getBrowseUrlAndType('vrt-id');
			expect(info.startTime).toBeUndefined();
			expect(info.endTime).toBeUndefined();
		});

		it('returns the browseUrl for an avo item', async () => {
			const mockData: GetFileByByIdQuery = {
				graph_file: [
					{
						premis_stored_at: 'vrt/item-1',
						isRootOf: [
							{
								includes: [
									{
										representation: {
											represents: { dctermsFormat: [{ dcterms_format: 'video' }] },
										},
									},
								],
							},
						],
						hasMediaFragment: [],
					},
				],
			};
			mockDataService.execute.mockResolvedValueOnce(mockData);
			const info = await playerTicketService.getBrowseUrlAndType('vrt-id');
			expect(info.browsePath).toEqual('vrt/item-1');
		});

		it('throws a not found exception if the item was not found', async () => {
			const mockData: GetFileByByIdQuery = {
				graph_file: [],
			};
			mockDataService.execute.mockResolvedValueOnce(mockData);
			// biome-ignore lint/suspicious/noExplicitAny: any error type could be thrown
			let error: any;
			try {
				await playerTicketService.getBrowseUrlAndType('unknown-id');
				// biome-ignore lint/suspicious/noExplicitAny: any error type could be thrown
			} catch (e: any) {
				error = e;
			}
			expect(error.response).toEqual({
				additionalInfo: {
					id: 'unknown-id',
				},
				innerException: null,
				message: 'Object browse url not found',
			});
		});
	});

	describe('getPlayerToken', () => {
		it('returns a token for a playable item', async () => {
			mockTicketServiceRequest('/vrt/browse.mp4', {
				app: 'hetarchief.be',
				client: '',
				referer: 'referer',
				maxage: 14401,
			});

			const token = await playerTicketService.getPlayerToken('vrt/browse.mp4', {
				referer: 'referer',
				ip: '',
				isPublicDomain: false,
			});
			expect(token).toEqual(mockPlayerTicket.jwt);
		});

		it('uses the fallback referer if none was set', async () => {
			mockTicketServiceRequest('/vrt/browse.mp4', {
				app: 'hetarchief.be',
				client: '',
				referer: FAKE_HOST,
				maxage: 14401,
			});
			const token = await playerTicketService.getPlayerToken('vrt/browse.mp4', {
				referer: undefined,
				ip: '',
				isPublicDomain: false,
			});
			expect(token).toEqual(mockPlayerTicket.jwt);
		});

		it('return a 15 year token for public domain images', async () => {
			mockTicketServiceRequest(
				'/vrt/browse.mp4',
				{
					app: 'hetarchief.be',
					client: '',
					referer: '',
					maxage: 15 * 365 * 24 * 60 * 60, // 15 years
				},
				{
					...mockPlayerTicket,
					jwt: `${mockPlayerTicket.jwt}15j`, // Simulate a 15 year token
				}
			);
			const token = await playerTicketService.getPlayerToken('vrt/browse.mp4', {
				referer: undefined,
				ip: '',
				isPublicDomain: true,
			});
			expect(token).toEqual(`${mockPlayerTicket.jwt}15j`);
		});
	});

	describe('getThumbnailToken', () => {
		it('returns a thumbnail token', async () => {
			// Local ips are replaced by the public ip
			mockTicketServiceRequest('/TESTBEELD/keyframes_all', {
				app: 'hetarchief.be',
				client: FAKE_PUBLIC_IP,
				referer: 'referer',
				maxage: 14401,
			});

			mockCacheManager.wrap.mockImplementationOnce(async (_key, fn) => {
				return await fn();
			});
			const token = await playerTicketService.getThumbnailTokenCached('TESTBEELD/keyframes_all', {
				referer: 'referer',
				ip: '127.0.0.1',
			});
			expect(token).toEqual(mockPlayerTicket.jwt);
		});

		it('throws an InternalServerErrorException on error', async () => {
			mockCacheManager.wrap.mockRejectedValueOnce('error');
			// biome-ignore lint/suspicious/noExplicitAny: any error type could be thrown
			let error: any;
			try {
				await playerTicketService.getThumbnailTokenCached('/TESTBEELD/keyframes_all', {
					referer: 'referer',
					ip: '127.0.0.1',
				});
			} catch (e) {
				error = e;
			}
			expect(error.name).toEqual('InternalServerErrorException');
			expect(error.message).toEqual('Could not get a thumbnail token');
		});
	});

	describe('getThumbnailUrl', () => {
		it('returns a thumbnail url', async () => {
			const mockData: GetThumbnailUrlByIdQuery = {
				graph__intellectual_entity: [
					{ schema_identifier: null, schema_thumbnail_url: 'vrt/item-1' },
				],
			};
			mockDataService.execute.mockResolvedValueOnce(mockData);
			const getThumbnailTokenSpy = vi
				.spyOn(playerTicketService, 'getThumbnailTokenCached')
				.mockResolvedValueOnce(mockPlayerTicket.jwt);

			const url = await playerTicketService.getThumbnailUrl('vrt-id', {
				referer: 'referer',
				ip: '',
			});
			expect(url).toEqual(`${FAKE_MEDIA_SERVICE_URL}/vrt/item-1?token=${mockPlayerTicket.jwt}`);

			getThumbnailTokenSpy.mockRestore();
		});
	});

	describe('resolveThumbnailUrl', () => {
		it('does not get a token for an invalid path', async () => {
			const getThumbnailTokenSpy = vi.spyOn(playerTicketService, 'getThumbnailTokenCached');

			const url = await playerTicketService.resolveThumbnailUrl('', { referer: 'referer', ip: '' });
			expect(url).toBeNull();
			expect(getThumbnailTokenSpy).not.toBeCalled();

			getThumbnailTokenSpy.mockRestore();
		});

		it('does not get a token for an invalid referer', async () => {
			const getThumbnailTokenSpy = vi.spyOn(playerTicketService, 'getThumbnailTokenCached');

			const url = await playerTicketService.resolveThumbnailUrl('http://thumbnail.jpg', {
				referer: null,
				ip: '',
			});
			expect(url).toEqual('http://thumbnail.jpg');
			expect(getThumbnailTokenSpy).not.toBeCalled();

			getThumbnailTokenSpy.mockRestore();
		});
	});

	describe('getThumbnailPath', () => {
		it('returns the thumbnail url for an item', async () => {
			const mockData: GetThumbnailUrlByIdQuery = {
				graph__intellectual_entity: [
					{ schema_identifier: null, schema_thumbnail_url: 'vrt/item-1' },
				],
			};
			mockDataService.execute.mockResolvedValueOnce(mockData);
			const url = await playerTicketService.getThumbnailPath('vrt-id');
			expect(url).toEqual('vrt/item-1');
		});

		it('throws a notfoundexception if the item was not found', async () => {
			const mockData: GetThumbnailUrlByIdQuery = {
				graph__intellectual_entity: [],
			};
			mockDataService.execute.mockResolvedValueOnce(mockData);
			// biome-ignore lint/suspicious/noExplicitAny: any error type could be thrown
			let error: any;
			try {
				await playerTicketService.getThumbnailPath('unknown-id');
			} catch (e) {
				error = e;
			}
			expect(error.response).toEqual({
				error: 'Not Found',
				message: "Object IE with id 'unknown-id' not found",
				statusCode: 404,
			});
		});
	});
});

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AvoCoreDatabaseType } from '@viaa/avo2-types';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { CollectionsService } from '../../collections/services/collections.service';
import { UsersService } from '../../users/users.service';
import { DataService } from './data.service';

@Controller()
class TestController {
	constructor(
		private usersService: UsersService,
		private collectionsService: CollectionsService
	) {}

	@Get('users-count')
	getUsersCount() {
		return this.usersService.getProfilesCount({});
	}

	@Get('collections')
	getCollections() {
		return this.collectionsService.fetchCollectionsOrBundles(10, 3);
	}
}

describe('DataService errors in the http response', () => {
	let graphqlServer: Server;
	let graphqlServerHangs: boolean;
	let app: INestApplication;

	beforeAll(async () => {
		graphqlServer = createServer((_req, res) => {
			if (!graphqlServerHangs) {
				res.setHeader('Content-Type', 'application/json');
				res.end(JSON.stringify({ errors: [{ message: 'field not found' }] }));
			}
		});
		await new Promise<void>((resolve) => graphqlServer.listen(0, '127.0.0.1', resolve));

		vi.spyOn(console, 'log').mockImplementation(() => undefined);
		vi.stubEnv('DATABASE_APPLICATION_TYPE', AvoCoreDatabaseType.avo);
		vi.stubEnv('GRAPHQL_URL', `http://127.0.0.1:${(graphqlServer.address() as AddressInfo).port}`);
		vi.stubEnv('GRAPHQL_SECRET', 'test');
		vi.stubEnv('GRAPHQL_TIMEOUT_MS', '100');

		const dataService = new DataService();
		const module = await Test.createTestingModule({
			controllers: [TestController],
			providers: [
				{ provide: UsersService, useValue: new UsersService(dataService) },
				{ provide: CollectionsService, useValue: new CollectionsService(dataService) },
			],
		})
			.setLogger(false as never)
			.compile();
		app = module.createNestApplication();
		await app.init();
	});

	afterAll(async () => {
		await app?.close();
		graphqlServer.closeAllConnections();
		await new Promise((resolve) => graphqlServer.close(resolve));
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	it.each(['/users-count', '/collections'])(
		'should return a 504 for %s when the graphql request times out',
		async (path) => {
			graphqlServerHangs = true;
			const response = await request(app.getHttpServer()).get(path);
			expect(response.status).toEqual(504);
		}
	);

	it.each(['/users-count', '/collections'])(
		'should return a 500 for %s when the graphql request fails for another reason',
		async (path) => {
			graphqlServerHangs = false;
			const response = await request(app.getHttpServer()).get(path);
			expect(response.status).toEqual(500);
		}
	);
});

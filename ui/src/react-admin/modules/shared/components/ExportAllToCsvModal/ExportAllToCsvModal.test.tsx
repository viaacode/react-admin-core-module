import { cleanup, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExportAllToCsvModal } from './ExportAllToCsvModal';

vi.mock('~shared/helpers/translation-functions', () => ({
	tText: (key: string) => key.split('___').pop(),
}));
vi.mock('~shared/helpers/show-toast', () => ({ showToast: vi.fn() }));

describe('<ExportAllToCsvModal />', () => {
	afterEach(cleanup);

	const renderModal = (props: { itemsPerRequest?: number; parallelRequests?: number }) => {
		let active = 0;
		const stats = { maxActive: 0 };
		const fetchTotalItems = vi.fn().mockResolvedValue(1200);
		const fetchMoreItems = vi.fn(async (offset: number, limit: number) => {
			active++;
			stats.maxActive = Math.max(stats.maxActive, active);
			await new Promise((resolve) => setTimeout(resolve, 5));
			active--;
			return Array.from({ length: Math.min(limit, 1200 - offset) }, (_, i) => ({ id: offset + i }));
		});
		render(
			<ExportAllToCsvModal
				title="Export"
				isOpen
				onClose={vi.fn()}
				fetchingItemsLabel="fetching"
				generatingCsvLabel="generating"
				fetchTotalItems={fetchTotalItems}
				fetchMoreItems={fetchMoreItems}
				renderValue={(item) => String(item.id)}
				columns={[{ id: 'id', label: 'Id' }]}
				exportFileName="export.csv"
				{...props}
			/>
		);
		return { stats, fetchTotalItems, fetchMoreItems };
	};

	const waitUntilReady = () =>
		waitFor(() => expect(screen.getByText('de-csv-is-klaar-om-te-downloaden')).toBeTruthy());

	it('should fetch every page once and the total only once', async () => {
		const { fetchTotalItems, fetchMoreItems } = renderModal({ itemsPerRequest: 500 });
		await waitUntilReady();

		expect(fetchTotalItems).toHaveBeenCalledTimes(1);
		expect(fetchMoreItems.mock.calls).toEqual([
			[0, 500],
			[500, 500],
			[1000, 500],
		]);
	});

	it('should not run more requests at once than parallelRequests', async () => {
		const { stats, fetchMoreItems } = renderModal({ itemsPerRequest: 100, parallelRequests: 3 });
		await waitUntilReady();

		expect(fetchMoreItems).toHaveBeenCalledTimes(12);
		expect(stats.maxActive).toBe(3);
	});

	it('should run 6 requests at once by default', async () => {
		const { stats } = renderModal({ itemsPerRequest: 100 });
		await waitUntilReady();

		expect(stats.maxActive).toBe(6);
	});
});

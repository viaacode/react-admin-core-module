import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

vi.mock('../../../react-admin/modules/shared/components/error/ErrorView.tsx', () => ({
	ErrorView: ({ message, actionButtons }: { message: ReactNode; actionButtons: string[] }) => (
		<div>
			{message}
			{actionButtons.join(',')}
		</div>
	),
}));

const CrashingPage = () => {
	throw new Error('page crashed');
};

describe('ErrorBoundary', () => {
	beforeEach(() => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('shows the error message when a page crashes, instead of loading forever', async () => {
		const router = createMemoryRouter([
			{ path: '/', Component: CrashingPage, ErrorBoundary: () => ErrorBoundary('test--route') },
		]);

		render(<RouterProvider router={router} />);

		expect(await screen.findByText(/Een onverwachte error is opgetreden/)).toBeInTheDocument();
		expect(screen.getByText(/page crashed/)).toBeInTheDocument();
		expect(screen.getByText(/home,helpdesk/)).toBeInTheDocument();
	});
});

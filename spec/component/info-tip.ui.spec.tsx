import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InfoTip } from '../../src/component/info-tip';
import { renderWithProviders } from '../helpers/render';

describe('InfoTip', () => {
    it('renders a tooltip without a native title prop on the child button', async () => {
        renderWithProviders(<InfoTip text="Helpful details" />);

        const button = screen.getByRole('button', { name: 'More information' });
        expect(button).not.toHaveAttribute('title');

        fireEvent.click(button);
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Helpful details');
    });
});

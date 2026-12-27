import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChordColorPicker } from '../../src/component/chord-color-picker';
import { renderWithProviders } from '../helpers/render';

describe('ChordColorPicker', () => {
    it('renders a color circle and shows the current color', () => {
        renderWithProviders(<ChordColorPicker color="#FF0000" onChange={vi.fn()} />);

        const button = screen.getByRole('button', { name: 'Chord colour' });
        const label = screen.getByText('Chord colour');
        expect(screen.getByTestId('chord-color-circle')).toBeInTheDocument();
        expect(button).not.toHaveTextContent('#');
        expect(button.children[0]).toBe(label);
        expect(button.children[1]).toBe(screen.getByTestId('chord-color-circle'));
        expect(screen.queryByTestId('color-swatch-FF0000')).toBeNull();
    });

    it('toggles the inline color grid when clicked', async () => {
        const user = userEvent.setup();
        renderWithProviders(<ChordColorPicker color="#000000" onChange={vi.fn()} />);

        const button = screen.getByRole('button', { name: 'Chord colour' });
        await user.click(button);
        expect(screen.getByTestId('color-swatch-FF0000')).toBeInTheDocument();
        expect(button).toHaveAttribute('aria-expanded', 'true');

        await user.click(button);
        expect(screen.queryByTestId('color-swatch-FF0000')).toBeNull();
        expect(button).toHaveAttribute('aria-expanded', 'false');
    });

    it('calls onChange and closes the grid when a color is selected', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        renderWithProviders(<ChordColorPicker color="#000000" onChange={onChange} />);

        await user.click(screen.getByRole('button', { name: 'Chord colour' }));
        await user.click(screen.getByTestId('color-swatch-FF0000'));

        expect(onChange).toHaveBeenCalledWith('#FF0000');
        expect(screen.queryByTestId('color-swatch-FF0000')).toBeNull();
    });

    it('closes the color grid on Escape', async () => {
        const user = userEvent.setup();
        renderWithProviders(<ChordColorPicker color="#000000" onChange={vi.fn()} />);

        const button = screen.getByRole('button', { name: 'Chord colour' });
        await user.click(button);
        expect(screen.getByTestId('color-swatch-FF0000')).toBeInTheDocument();

        await user.keyboard('{Escape}');

        expect(screen.queryByTestId('color-swatch-FF0000')).toBeNull();
        expect(button).toHaveAttribute('aria-expanded', 'false');
    });

    it('supports a custom label', () => {
        renderWithProviders(<ChordColorPicker color="#C0C0C0" onChange={vi.fn()} label="Presentation chord colour" />);

        const button = screen.getByRole('button', { name: 'Presentation chord colour' });
        expect(button).toHaveTextContent('Presentation chord colour');
        expect(button).not.toHaveTextContent('#');
    });

    it('opens a custom colour picker and reports the chosen colour', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        renderWithProviders(<ChordColorPicker color="#FF0000" onChange={onChange} />);

        await user.click(screen.getByRole('button', { name: 'Chord colour' }));
        const grid = screen.getByRole('group', { name: 'Chord colour' });
        expect(grid.children).toHaveLength(36);
        expect(grid.lastElementChild).toHaveClass('chord-color-custom-swatch');
        expect(screen.queryByTestId('color-swatch-993366')).toBeNull();
        const input = screen.getByLabelText('Custom colour') as HTMLInputElement;
        expect(input).toHaveValue('#ff0000');

        fireEvent.input(input, { target: { value: '#123456' } });
        expect(onChange).toHaveBeenCalledWith('#123456');
    });

    it('marks the custom swatch when the current colour is not in the palette', async () => {
        const user = userEvent.setup();
        renderWithProviders(<ChordColorPicker color="#123456" onChange={vi.fn()} />);

        await user.click(screen.getByRole('button', { name: 'Chord colour' }));
        expect(screen.getByLabelText('Custom colour').closest('label')).toHaveClass('selected');
    });

    it('falls back to a valid colour value for the custom picker when the stored colour is invalid', async () => {
        const user = userEvent.setup();
        renderWithProviders(<ChordColorPicker color="" onChange={vi.fn()} />);

        await user.click(screen.getByRole('button', { name: 'Chord colour' }));
        expect(screen.getByLabelText('Custom colour')).toHaveValue('#000000');
    });
});

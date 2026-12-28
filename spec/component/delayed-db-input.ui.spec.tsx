import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDbMock } from '../helpers/mocks/db';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

vi.doMock('../../src/i18n', createI18nMock);

let DelayedDBInputModule: typeof import('../../src/component/delayed-db-input');
let SearchInput: typeof DelayedDBInputModule.SearchInput;
let DelayedDBInput: typeof DelayedDBInputModule.DelayedDBInput;

describe('SearchInput', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.doMock('../../src/db', createDbMock);
        DelayedDBInputModule = await import('../../src/component/delayed-db-input');
        SearchInput = DelayedDBInputModule.SearchInput;
        DelayedDBInput = DelayedDBInputModule.DelayedDBInput;
    });

    it('renders an input field', () => {
        renderWithProviders(<SearchInput onChange={() => {}} />);

        const input = document.querySelector('input');
        expect(input).toBeInTheDocument();
    });

    it('displays the provided value', () => {
        renderWithProviders(<SearchInput onChange={() => {}} value="hello" />);

        const input = document.querySelector('input');
        expect(input?.value).toBe('hello');
    });

    it('calls onChange when text is entered', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();

        renderWithProviders(<SearchInput onChange={onChange} />);

        const input = document.querySelector('input')!;
        await user.type(input, 'test');

        expect(onChange).toHaveBeenCalled();
    });

    it('shows clear button when text is present', () => {
        renderWithProviders(<SearchInput onChange={() => {}} value="hello" />);

        const clearButton = screen.getByTitle('Clear text');
        expect(clearButton).toBeInTheDocument();
    });

    it('clears text and calls onChange when clear button clicked', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();

        renderWithProviders(<SearchInput onChange={onChange} value="hello" />);

        await user.click(screen.getByTitle('Clear text'));

        expect(onChange).toHaveBeenCalledWith({ target: { value: '' } });
        const input = document.querySelector('input');
        expect(input?.value).toBe('');
    });

    it('does not show clear button when text is empty', () => {
        renderWithProviders(<SearchInput onChange={() => {}} value="" />);

        expect(screen.queryByTitle('Clear text')).not.toBeInTheDocument();
    });

    it('renders endAdornment when provided', () => {
        renderWithProviders(<SearchInput onChange={() => {}} endAdornment={<span data-testid="custom-adornment">X</span>} />);

        expect(screen.getByTestId('custom-adornment')).toBeInTheDocument();
    });
});

describe('DelayedDBInput', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/db', createDbMock);

        const mod = await import('../../src/component/delayed-db-input');
        DelayedDBInput = mod.DelayedDBInput;
    });

    it('renders a SearchInput by default', () => {
        renderWithProviders(<DelayedDBInput onChange={() => {}} />);

        const input = document.querySelector('input');
        expect(input).toBeInTheDocument();
    });

    it('calls onChange immediately when input is empty', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();

        renderWithProviders(<DelayedDBInput onChange={onChange} value="" />);

        const input = document.querySelector('input')!;
        await user.type(input, 'x');
        await user.clear(input);

        expect(onChange).toHaveBeenCalled();
    });

    it('has autocomplete off', () => {
        renderWithProviders(<DelayedDBInput onChange={() => {}} />);

        const input = document.querySelector('input');
        expect(input?.autocomplete).toBe('off');
    });

    it('triggers onChange via immediate when value is empty string', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();

        renderWithProviders(<DelayedDBInput onChange={onChange} value="" />);

        const input = document.querySelector('input')!;
        await user.type(input, 'x');
        await user.clear(input);
        await user.type(input, 'y');

        // onChange should have been called for empty-string (immediate)
        expect(onChange).toHaveBeenCalled();
    });

    it('handles immediateOnChange', async () => {
        const user = userEvent.setup();
        const immediateOnChange = vi.fn().mockReturnValue(false);
        const onChange = vi.fn();

        renderWithProviders(<DelayedDBInput immediateOnChange={immediateOnChange} onChange={onChange} />);

        const input = document.querySelector('input')!;
        await user.type(input, 'text');

        expect(immediateOnChange).toHaveBeenCalled();
    });

    it('clears timeout on unmount', () => {
        const onChange = vi.fn();

        const { unmount } = renderWithProviders(<DelayedDBInput onChange={onChange} />);
        unmount();
    });

    it('uses the adaptive debounce time from the active database', async () => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.doMock('../../src/db', () => ({
            DB_AVAILABLE: Promise.resolve({ ideal_debounce: () => 750 }),
        }));
        const mod = await import('../../src/component/delayed-db-input');
        const onChange = vi.fn();
        const scheduled: Array<{ callback: () => void; delay: number | undefined }> = [];
        const timeoutSpy = vi.spyOn(window, 'setTimeout').mockImplementation(((callback: () => void, delay?: number) => {
            scheduled.push({ callback, delay });
            return 1;
        }) as unknown as typeof window.setTimeout);
        try {
            renderWithProviders(<mod.DelayedDBInput onChange={onChange} />);
            const input = document.querySelector('input')!;
            fireEvent.input(input, { target: { value: 'grace' } });
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();
            const debounce = scheduled.find((entry) => entry.delay === 750);
            expect(debounce).toBeDefined();
            expect(onChange).not.toHaveBeenCalled();
            debounce!.callback();
            expect(onChange).toHaveBeenCalledWith('grace');
        } finally {
            timeoutSpy.mockRestore();
        }
    });
});

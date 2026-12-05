import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import OtpInput from '../components/OtpInput';

describe('OtpInput', () => {
  it('renders the correct number of digit boxes', () => {
    render(<OtpInput length={6} value="" onChange={() => {}} />);
    expect(screen.getAllByLabelText(/Digit \d of verification code/)).toHaveLength(6);
  });

  it('calls onChange with the updated code when a digit is typed', () => {
    const handleChange = vi.fn();
    render(<OtpInput length={6} value="" onChange={handleChange} />);
    const firstBox = screen.getByLabelText('Digit 1 of verification code');
    fireEvent.change(firstBox, { target: { value: '5' } });
    expect(handleChange).toHaveBeenCalledWith('5');
  });

  it('advances focus to the next box after typing a digit', () => {
    const handleChange = vi.fn();
    const { rerender } = render(<OtpInput length={6} value="" onChange={handleChange} />);
    const firstBox = screen.getByLabelText('Digit 1 of verification code');
    fireEvent.change(firstBox, { target: { value: '5' } });
    rerender(<OtpInput length={6} value="5" onChange={handleChange} />);
    expect(screen.getByLabelText('Digit 2 of verification code')).toHaveFocus();
  });

  it('handles pasted full codes by distributing digits across boxes', () => {
    const handleChange = vi.fn();
    render(<OtpInput length={6} value="" onChange={handleChange} />);
    const firstBox = screen.getByLabelText('Digit 1 of verification code');
    const pasteEvent = { clipboardData: { getData: () => '123456' }, preventDefault: () => {} };
    fireEvent.paste(firstBox, pasteEvent);
    expect(handleChange).toHaveBeenCalledWith('123456');
  });
});

import { act, fireEvent, render, screen } from '@testing-library/react';
import App from './App';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('zeigt den Fokus-Timer mit 25 Minuten', () => {
  render(<App />);
  expect(screen.getByRole('timer')).toHaveTextContent('25:00');
});

test('Start lässt den Timer herunterzählen', () => {
  render(<App />);
  fireEvent.click(screen.getByText('Start'));
  act(() => {
    jest.advanceTimersByTime(3000);
  });
  expect(screen.getByRole('timer')).toHaveTextContent('24:57');
  expect(screen.getByText('Pause')).toBeInTheDocument();
});

test('Überspringen wechselt nach dem Fokus in die kurze Pause', () => {
  render(<App />);
  fireEvent.click(screen.getByText('Überspringen'));
  expect(screen.getByRole('timer')).toHaveTextContent('05:00');
  expect(screen.getByText('1 Fokus-Runde geschafft')).toBeInTheDocument();
});

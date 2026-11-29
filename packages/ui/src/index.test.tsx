/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { Button } from './index';
test('forwards accessible button props and clicks', () => {
  const onClick = jest.fn();
  render(<Button onClick={onClick}>Опитай отново</Button>);
  const button = screen.getByRole('button', { name: 'Опитай отново' });
  expect(button.getAttribute('type')).toBe('button');
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

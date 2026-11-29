jest.mock('./check', () => ({ checkQuality: jest.fn() }));
beforeEach(() => {
  process.exitCode = 0;
});
afterEach(() => {
  process.exitCode = 0;
  jest.restoreAllMocks();
});
test.each([[], ['broken layer']])(
  'CLI sets failure status when needed: %s',
  async (...failures) => {
    jest.resetModules();
    const { checkQuality } = await import('./check');
    jest.mocked(checkQuality).mockReturnValue(failures);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await import('./run');
    expect(process.exitCode).toBe(failures.length ? 1 : 0);
    expect(error).toHaveBeenCalledTimes(failures.length ? 1 : 0);
  },
);

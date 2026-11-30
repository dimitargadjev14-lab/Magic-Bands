const limits: [RegExp, number][] = [
  [/\.(test|spec)\.tsx?$/, 500],
  [/\/(app|screens)\//, 250],
  [/\/(components|ui)\//, 200],
  [/\/(hooks|store|queries)\//, 180],
  [/\.controller\.ts$/, 180],
  [/\/application\/.*\.store\.ts$/, 150],
  [/\/infrastructure\/.*\.store\.ts$/, 280],
  [/\.mapper\.ts$/, 180],
  [/\/(application|api)\/.*\.(service|repository|facade|use-cases)\.ts$/, 220],
];
export function fileSizeErrors(path: string, content: string): string[] {
  const limit = limits.find(([pattern]) => pattern.test(path))?.[1] ?? 250;
  const lines = content.trimEnd().split('\n').length;
  return lines > limit ? [`${path}: ${lines} lines exceeds ${limit}`] : [];
}

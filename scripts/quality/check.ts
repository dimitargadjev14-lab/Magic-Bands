import { architectureErrors } from './architecture';
import { fileSizeErrors } from './file-size';
import { manifestErrors } from './e2e-manifest';
import { sourceFiles } from './source-files';
import { dependencyCycleErrors } from './dependency-cycles';

export function checkQuality(root: string) {
  const files = sourceFiles(root);
  return [
    ...dependencyCycleErrors(files),
    ...files.flatMap(({ path, content }) => [
      ...architectureErrors(path, content),
      ...fileSizeErrors(path, content),
    ]),
    ...manifestErrors(
      files
        .filter(({ path }) => path.startsWith('e2e/'))
        .map(({ content }) => content)
        .join('\n'),
    ),
  ];
}

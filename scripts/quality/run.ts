import { checkQuality } from './check';
const failures = checkQuality('.');
if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}

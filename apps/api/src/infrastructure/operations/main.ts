import { runOperation } from './run';

void runOperation(process.env).then((code) => {
  process.exitCode = code;
});

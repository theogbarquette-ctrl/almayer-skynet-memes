// Liga os hooks de .githooks neste clone. Roda no npm ci/npm install; fora de um clone git, não faz nada.
import { spawnSync } from 'node:child_process';
const git = (...a) => spawnSync('git', a, { encoding: 'utf8' });
if (git('rev-parse', '--git-dir').status === 0 && !git('config', 'core.hooksPath').stdout?.trim()) git('config', 'core.hooksPath', '.githooks');

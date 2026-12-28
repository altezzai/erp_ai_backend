'use strict';

const path = require('path');
const { spawnSync } = require('child_process');

const COMMANDS = {
  create: [['db:create']],
  migrate: [['db:migrate']],
  'migrate:status': [['db:migrate:status']],
  'migrate:undo': [['db:migrate:undo']],
  'migrate:undo:all': [['db:migrate:undo:all']],
  seed: [['db:seed:all']],
  'seed:undo': [['db:seed:undo:all']],
  setup: [['db:migrate'], ['db:seed:all']],
  init: [['db:create'], ['db:migrate'], ['db:seed:all']],
};

function parseArgs(argv) {
  const args = argv.slice(2);
  let command = null;
  let env = process.env.NODE_ENV || 'development';
  const extra = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--env' && args[i + 1]) {
      env = args[i + 1];
      i += 1;
    } else if (arg.startsWith('--env=')) {
      env = arg.slice('--env='.length);
    } else if (!command && !arg.startsWith('-')) {
      command = arg;
    } else {
      extra.push(arg);
    }
  }

  return { command, env, extra };
}

function main() {
  const { command, env, extra } = parseArgs(process.argv);

  if (!command || !COMMANDS[command]) {
    console.error(
      `Usage: node ${path.relative(process.cwd(), __filename)} <${Object.keys(COMMANDS).join('|')}> [--env development|production|test]`,
    );
    process.exit(1);
  }

  const sequelizeBin = require.resolve('sequelize-cli/lib/sequelize');
  const dbDir = __dirname;
  const baseFlags = [
    '--config',
    path.join(dbDir, 'config.js'),
    '--migrations-path',
    path.join(dbDir, 'migrations'),
    '--seeders-path',
    path.join(dbDir, 'seeders'),
    '--models-path',
    path.join(dbDir, 'models'),
    '--env',
    env,
  ];

  const steps = COMMANDS[command];
  for (const stepArgs of steps) {
    console.log(
      `\n> sequelize-cli ${stepArgs.join(' ')} (env: ${env}, dir: ${path.relative(process.cwd(), dbDir)})`,
    );
    const result = spawnSync(
      process.execPath,
      [sequelizeBin, ...stepArgs, ...baseFlags, ...extra],
      {
        stdio: 'inherit',
        env: { ...process.env, NODE_ENV: env },
      },
    );

    if (result.error) {
      console.error(result.error.message);
      process.exit(1);
    }

    if (result.status !== 0) {
      process.exit(result.status ?? 1);
    }
  }
}

main();

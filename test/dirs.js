const path = require('path');

const test = require('ava');

const shell = require('..');

test.beforeEach(() => {
  shell.config.resetForTesting();
  shell.pushd('test/resources/pushd');
  shell.pushd('a');
});

//
// Valids
//

const trail = [
  path.resolve(path.resolve(), 'test/resources/pushd/a'),
  path.resolve(path.resolve(), 'test/resources/pushd'),
  path.resolve(),
];

test('no arguments', t => {
  t.deepEqual(shell.dirs(), trail);
});

test('Single items', t => {
  t.is(shell.dirs('+0'), trail[0]);
  t.is(shell.dirs('+1'), trail[1]);
  t.is(shell.dirs('+2'), trail[2]);
  t.is(shell.dirs('-0'), trail[2]);
  t.is(shell.dirs('-1'), trail[1]);
  t.is(shell.dirs('-2'), trail[0]);
});

test('Clearing items', t => {
  t.deepEqual(shell.dirs('-c'), []);
  t.falsy(shell.error());
});

function resetStack() {
  shell.dirs('-c');
  shell.cd(trail[2]);
  shell.pushd('-q', trail[1]);
  shell.pushd('-q', trail[0]);
}

test('pushd -n with no arguments leaves the stack unchanged', t => {
  resetStack();
  const cwd = process.cwd();
  t.deepEqual(shell.pushd('-nq'), trail);
  t.is(process.cwd(), cwd);
  t.deepEqual(shell.dirs('-q'), trail);
});

test('pushd +0 leaves the stack unchanged', t => {
  resetStack();
  const cwd = process.cwd();
  t.deepEqual(shell.pushd('-q', '+0'), trail);
  t.is(process.cwd(), cwd);
  t.deepEqual(shell.dirs('-q'), trail);
});

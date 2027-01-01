const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const test = require('ava');

const shell = require('..');
const common = require('../src/common');

shell.config.silent = true;

//
// Invalids
//

test('no args', t => {
  const result = shell.tail();
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('line count option without a value or files', t => {
  const result = shell.tail('-n');
  t.is(result.code, 1);
  t.is(result.stderr, 'tail: no paths given');
});

test('file does not exist', t => {
  t.falsy(fs.existsSync('/asdfasdf')); // sanity check
  const result = shell.tail('/asdfasdf');
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('directory', t => {
  t.truthy(common.statFollowLinks('test/resources/').isDirectory()); // sanity check
  const result = shell.tail('test/resources/');
  t.truthy(shell.error());
  t.is(result.code, 1);
  t.is(result.stderr, "tail: error reading 'test/resources/': Is a directory");
});

//
// Valids
//

const bottomOfFile1 = ['file1 50', 'file1 49', 'file1 48', 'file1 47', 'file1 46',
                       'file1 45', 'file1 44', 'file1 43', 'file1 42', 'file1 41',
                       'file1 40', 'file1 39', 'file1 38', 'file1 37', 'file1 36',
                       'file1 35', 'file1 34', 'file1 33', 'file1 32', 'file1 31'];
const bottomOfFile2 = ['file2 50', 'file2 49', 'file2 48', 'file2 47', 'file2 46',
                       'file2 45', 'file2 44', 'file2 43', 'file2 42', 'file2 41',
                       'file2 40', 'file2 39', 'file2 38', 'file2 37', 'file2 36',
                       'file2 35', 'file2 34', 'file2 33', 'file2 32', 'file2 31'];

test('simple', t => {
  const result = shell.tail('test/resources/head/file1.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), bottomOfFile1.slice(0, 10).reverse().join('\n') + '\n');
});

test('zero lines from multiple files', t => {
  const result = shell.tail({ '-n': 0 }, 'test/resources/head/shortfile1',
    'test/resources/file1');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), '');
});

test('zero lines with separate option', t => {
  const result = shell.tail('-n', 0, 'test/resources/head/shortfile1');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), '');
});

test('zero lines from a pipe', t => {
  [0, '0', '-0'].forEach(numLines => {
    const result = shell.ShellString('first\nlast\n').tail({ '-n': numLines });
    t.falsy(shell.error());
    t.is(result.code, 0);
    t.is(result.toString(), '');
  });
});

test('zero lines still reports missing files', t => {
  const result = shell.tail({ '-n': 0 }, '/asdfasdf');
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('positive zero starts at the first line with separate option', t => {
  const result = shell.tail('-n', '+0', 'test/resources/head/file1.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), fs.readFileSync('test/resources/head/file1.txt', 'utf8'));
});

test('positive zero starts at the first line with object option', t => {
  const result = shell.ShellString('first\nlast').tail({ '-n': '+0' });
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'first\nlast');
});

test('multiple files', t => {
  const result = shell.tail('test/resources/head/file2.txt', 'test/resources/head/file1.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(),
    bottomOfFile2
      .slice(0, 10)
      .reverse()
      .concat(bottomOfFile1.slice(0, 10).reverse())
      .join('\n') + '\n');
});

test('multiple files, array syntax', t => {
  const result = shell.tail(['test/resources/head/file2.txt', 'test/resources/head/file1.txt']);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(),
    bottomOfFile2
      .slice(0, 10)
      .reverse()
      .concat(bottomOfFile1.slice(0, 10).reverse())
      .join('\n') + '\n');
});

test('reading more lines than are in the file (no trailing newline)', t => {
  const result = shell.tail('test/resources/file2', 'test/resources/file1');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'test2\ntest1'); // these files only have one line (no \n)
});

test('reading more lines than are in the file (with trailing newline)', t => {
  const result = shell.tail('test/resources/head/shortfile2', 'test/resources/head/shortfile1');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'short2\nshort1\n'); // these files only have one line (with \n)
});

test('globbed file', t => {
  const result = shell.tail('test/resources/head/file?.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(),
    bottomOfFile1
      .slice(0, 10)
      .reverse()
      .concat(bottomOfFile2.slice(0, 10).reverse())
      .join('\n') + '\n');
});

test("with '-n <num>' option", t => {
  const result = shell.tail('-n', 4, 'test/resources/head/file2.txt',
    'test/resources/head/file1.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(),
    bottomOfFile2
      .slice(0, 4)
      .reverse()
      .concat(bottomOfFile1.slice(0, 4).reverse())
      .join('\n') + '\n');
});

test("with '-n +<num>' option", t => {
  const result = shell.tail('-n', '+48', 'test/resources/head/file2.txt',
    'test/resources/head/file1.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(),
    bottomOfFile2
      .slice(0, 3)
      .reverse()
      .concat(bottomOfFile1.slice(0, 3).reverse())
      .join('\n') + '\n');
});

test("with '{-n: <num>}' option", t => {
  const result = shell.tail({ '-n': 4 }, 'test/resources/head/file2.txt',
    'test/resources/head/file1.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(),
    bottomOfFile2
      .slice(0, 4)
      .reverse()
      .concat(bottomOfFile1.slice(0, 4).reverse())
      .join('\n') + '\n');
});

test("with '{-n: +<num>}' option", t => {
  const result = shell.tail({ '-n': '+48' }, 'test/resources/head/file2.txt',
    'test/resources/head/file1.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(),
    bottomOfFile2
      .slice(0, 3)
      .reverse()
      .concat(bottomOfFile1.slice(0, 3).reverse())
      .join('\n') + '\n');
});

test('negative values are the same as positive values', t => {
  const result = shell.tail('-n', -4, 'test/resources/head/file2.txt',
    'test/resources/head/file1.txt');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(),
    bottomOfFile2
      .slice(0, 4)
      .reverse()
      .concat(bottomOfFile1.slice(0, 4).reverse())
      .join('\n') + '\n');
});

test('follow option without valid files', t => {
  let result = shell.tail('-f');
  t.is(result.code, 1);
  t.is(result.stderr, 'tail: no paths given');

  result = shell.tail('-f', '/asdfasdf');
  t.is(result.code, 1);
  t.is(result.stderr, 'tail: no such file or directory: /asdfasdf');

  result = shell.tail('-f', 'test/resources/');
  t.is(result.code, 1);
  t.is(result.stderr, "tail: error reading 'test/resources/': Is a directory");
});

test('follow option with piped input', t => {
  let result = shell.echo('hello').tail('-f');
  t.is(result.code, 1);
  t.is(result.stderr, 'tail: cannot follow standard input');

  result = shell.echo('hello').tail('-f', 'test/resources/head/file1.txt');
  t.is(result.code, 1);
  t.is(result.stderr, 'tail: cannot follow standard input');
});

function waitForOutput(getOutput, expected) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (getOutput().includes(expected)) {
        clearInterval(timer);
        resolve();
      } else if (Date.now() - started > 5000) {
        clearInterval(timer);
        reject(new Error('timed out waiting for ' + JSON.stringify(expected)
          + ' in ' + JSON.stringify(getOutput())));
      }
    }, 20);
  });
}

test.serial('follow option follows appends, truncation, and rotation', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelljs-tail-'));
  const file = path.join(dir, 'file.log');
  fs.writeFileSync(file, 'one\ntwo\nthree\n');
  const script = [
    'const shell = require(process.argv[1]);',
    "shell.tail('-fn', 2, process.argv[2]);",
  ].join('\n');
  const child = childProcess.spawn(process.execPath,
    ['-e', script, path.join(__dirname, '..'), file],
    { stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  let stderr = '';
  child.stdout.on('data', chunk => {
    output += chunk;
  });
  child.stderr.on('data', chunk => {
    stderr += chunk;
  });
  try {
    await waitForOutput(() => output, 'two\nthree\n');
    t.false(output.includes('one'));

    fs.appendFileSync(file, 'four\n');
    await waitForOutput(() => output, 'four\n');

    fs.writeFileSync(file, 'five\n');
    await waitForOutput(() => output, 'five\n');

    fs.renameSync(file, path.join(dir, 'file.log.old'));
    await new Promise(resolve => { setTimeout(resolve, 250); });
    fs.writeFileSync(file, 'six\n');
    await waitForOutput(() => output, 'six\n');

    t.is(output, 'two\nthree\nfour\nfive\nsix\n');
    t.is(stderr, '');
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise(resolve => {
        child.on('exit', resolve);
      });
      child.kill('SIGKILL');
      await exited;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const fs = require('fs');

const test = require('ava');

const shell = require('..');
const utils = require('./utils/utils');

test.beforeEach(t => {
  t.context.tmp = utils.getTempDir();
  shell.config.resetForTesting();
  shell.cp('-r', 'test/resources', t.context.tmp);
});

test.afterEach.always(t => {
  shell.rm('-rf', t.context.tmp);
});


//
// Invalids
//

test('no arguments', t => {
  const result = shell.sed();
  t.truthy(shell.error());
  t.is(result.code, 1);
  t.truthy(result.stderr);
});

test('only one argument', t => {
  const result = shell.sed(/asdf/g);
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('only two arguments', t => {
  const result = shell.sed(/asdf/g, 'nada');
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('no such file', t => {
  t.falsy(fs.existsSync('asdfasdf')); // sanity check
  const result = shell.sed(/asdf/g, 'nada', 'asdfasdf');
  t.truthy(shell.error());
  t.is(result.code, 2);
  t.is(result.stderr, 'sed: no such file or directory: asdfasdf');
});

// TODO(nate): flaky test
test('if at least one file is missing, this should be an error', t => {
  t.falsy(fs.existsSync('asdfasdf')); // sanity check
  t.truthy(fs.existsSync(`${t.context.tmp}/file1`)); // sanity check
  const result = shell.sed(/asdf/g, 'nada', `${t.context.tmp}/file1`, 'asdfasdf');
  t.truthy(shell.error());
  t.is(result.code, 2);
  t.is(result.stderr, 'sed: no such file or directory: asdfasdf');
});

test('directory', t => {
  const result = shell.sed(/asdf/g, 'nada', t.context.tmp);
  t.truthy(shell.error());
  t.is(result.code, 2);
  t.is(result.stderr, `sed: ${t.context.tmp}: Is a directory`);
});

test('directory among files still processes the other files', t => {
  const result = shell.sed('test1', 'hello', t.context.tmp, `${t.context.tmp}/file1`);
  t.truthy(shell.error());
  t.is(result.code, 2);
  t.is(result.stderr, `sed: ${t.context.tmp}: Is a directory`);
  t.is(result.stdout, 'hello');
});

test('directory among files with in-place replacement', t => {
  const result = shell.sed('-i', 'test1', 'hello', t.context.tmp, `${t.context.tmp}/file1`);
  t.truthy(shell.error());
  t.is(result.code, 2);
  t.is(result.stderr, `sed: ${t.context.tmp}: Is a directory`);
  t.is(fs.readFileSync(`${t.context.tmp}/file1`, 'utf8'), 'hello');
});

//
// Valids
//

test('search with a string', t => {
  const result = shell.sed('test1', 'hello', `${t.context.tmp}/file1`);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'hello');
});

test('search with a regex', t => {
  const result = shell.sed(/test1/, 'hello', `${t.context.tmp}/file1`);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'hello');
});

test('replace with a number instead of a string', t => {
  const result = shell.sed(/test1/, 1234, `${t.context.tmp}/file1`);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), '1234');
});

test('replace using a function', t => {
  const replaceFun = match => match.toUpperCase() + match;
  const result = shell.sed(/test1/, replaceFun, `${t.context.tmp}/file1`);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'TEST1test1');
});

test('-i option', t => {
  const result = shell.sed('-i', /test1/, 'hello', `${t.context.tmp}/file1`);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), '');
  t.is(shell.cat(`${t.context.tmp}/file1`).toString(), 'hello');
});

test('make sure * in regex is not globbed', t => {
  const result = shell.sed(/alpha*beta/, 'hello', 'test/resources/grep/file');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(
    result.toString(),
    'hello\nhowareyou\nhello\nthis line ends in.js\nlllllllllllllllll.js\n'
  );
});

test('make sure * in string-regex is not globbed', t => {
  const result = shell.sed('alpha*beta', 'hello', 'test/resources/grep/file');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(
    result.toString(),
    'hello\nhowareyou\nhello\nthis line ends in.js\nlllllllllllllllll.js\n'
  );
});

test('make sure * in regex is not globbed (matches something)', t => {
  const result = shell.sed(/l*\.js/, '', 'test/resources/grep/file');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(
    result.toString(),
    'alphaaaaaaabeta\nhowareyou\nalphbeta\nthis line ends in\n\n'
  );
});

test('make sure * in string-regex is not globbed (matches something)', t => {
  const result = shell.sed('l*\\.js', '', 'test/resources/grep/file');
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(
    result.toString(),
    'alphaaaaaaabeta\nhowareyou\nalphbeta\nthis line ends in\n\n'
  );
});

test('multiple file names', t => {
  // file1/file2 have no trailing newline; unix sed inserts one newline between them
  const result = shell.sed('test', 'hello', `${t.context.tmp}/file1`,
    `${t.context.tmp}/file2`);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'hello1\nhello2');
});

test('array of file names (and try it out with a simple regex)', t => {
  const result = shell.sed(/t.*st/, 'hello', [`${t.context.tmp}/file1`,
    `${t.context.tmp}/file2`]);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'hello1\nhello2');
});

test('multiple files with trailing newlines do not get an extra separator', t => {
  // Regression for #1068: joining with '\n' produced hello1\n\nhello2\n
  const result = shell.sed('test', 'hello', `${t.context.tmp}/file1.txt`,
    `${t.context.tmp}/file2.txt`);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), 'hello1\nhello2\n');
});

test('multiple file names, with in-place-replacement', t => {
  const result = shell.sed('-i', 'test', 'hello', [`${t.context.tmp}/file1`,
    `${t.context.tmp}/file2`]);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), '');
  t.is(shell.cat(`${t.context.tmp}/file1`).toString(), 'hello1');
  t.is(shell.cat(`${t.context.tmp}/file2`).toString(), 'hello2');
});

test('glob file names, with in-place-replacement', t => {
  t.is(shell.cat(`${t.context.tmp}/file1.txt`).toString(), 'test1\n');
  t.is(shell.cat(`${t.context.tmp}/file2.txt`).toString(), 'test2\n');
  const result = shell.sed('-i', 'test', 'hello', `${t.context.tmp}/file*.txt`);
  t.falsy(shell.error());
  t.is(result.code, 0);
  t.is(result.toString(), '');
  t.is(shell.cat(`${t.context.tmp}/file1.txt`).toString(), 'hello1\n');
  t.is(shell.cat(`${t.context.tmp}/file2.txt`).toString(), 'hello2\n');
});

test('line anchors do not replace the split sentinel after a final newline', t => {
  const file = `${t.context.tmp}/anchors.txt`;

  fs.writeFileSync(file, 'one\n');
  let result = shell.sed(/^/, '> ', file);
  t.is(result.code, 0);
  t.is(result.stdout, '> one\n');

  fs.writeFileSync(file, 'one\n\n');
  result = shell.sed(/^/, '> ', file);
  t.is(result.code, 0);
  t.is(result.stdout, '> one\n> \n');

  fs.writeFileSync(file, '\n');
  result = shell.sed(/^/, '> ', file);
  t.is(result.code, 0);
  t.is(result.stdout, '> \n');

  fs.writeFileSync(file, 'one\r\n');
  result = shell.sed(/^/, '> ', file);
  t.is(result.code, 0);
  t.is(result.stdout, '> one\r\n');

  fs.writeFileSync(file, 'one');
  result = shell.sed(/^/, '> ', file);
  t.is(result.code, 0);
  t.is(result.stdout, '> one');
});

test('replacement callbacks only see actual lines, including blank lines', t => {
  const file = `${t.context.tmp}/callback.txt`;
  fs.writeFileSync(file, 'one\n\n');
  const seen = [];
  const result = shell.sed(/^.*$/, line => {
    seen.push(line);
    return `[${line}]`;
  }, file);
  t.deepEqual(seen, ['one', '']);
  t.is(result.stdout, '[one]\n[]\n');
});

test('in-place anchored replacements preserve the final newline', t => {
  const file = `${t.context.tmp}/inplace.txt`;
  fs.writeFileSync(file, 'one\n');
  const result = shell.sed('-i', /$/, '!', file);
  t.is(result.code, 0);
  t.is(result.stdout, '');
  t.is(fs.readFileSync(file, 'utf8'), 'one!\n');
});

test('piped anchored replacements preserve the final newline', t => {
  const result = shell.ShellString('one\n').sed(/^/, '> ');
  t.is(result.code, 0);
  t.is(result.stdout, '> one\n');
});

test('sticky regex state is preserved across files ending in a newline', t => {
  const first = `${t.context.tmp}/sticky-first.txt`;
  const second = `${t.context.tmp}/sticky-second.txt`;
  fs.writeFileSync(first, 'alpha\n');
  fs.writeFileSync(second, 'alpha\n');
  const regex = /alpha/y;
  t.is(shell.sed(regex, 'X', [first, second]).stdout, 'X\nX\n');
  t.is(regex.lastIndex, 0);
});

test('sticky regex state is preserved across calls ending in a newline', t => {
  const file = `${t.context.tmp}/sticky.txt`;
  fs.writeFileSync(file, 'alpha\n');
  const regex = /alpha/y;
  t.is(shell.sed(regex, 'X', file).stdout, 'X\n');
  t.is(regex.lastIndex, 0);
  t.is(shell.sed(regex, 'X', file).stdout, 'X\n');
  t.is(regex.lastIndex, 0);
});

test('sticky regex without a final newline retains its lastIndex', t => {
  const file = `${t.context.tmp}/sticky.txt`;
  fs.writeFileSync(file, 'alpha');
  const regex = /alpha/y;
  t.is(shell.sed(regex, 'X', file).stdout, 'X');
  t.is(regex.lastIndex, 5);
  t.is(shell.sed(regex, 'X', file).stdout, 'alpha');
  t.is(regex.lastIndex, 0);
});

test('sticky callbacks do not see the final split sentinel', t => {
  const file = `${t.context.tmp}/sticky.txt`;
  fs.writeFileSync(file, 'alpha\n\n');
  const regex = /^/y;
  const seen = [];
  t.is(shell.sed(regex, line => {
    seen.push(line);
    return 'X';
  }, file).stdout, 'Xalpha\nX\n');
  t.deepEqual(seen, ['', '']);
  t.is(regex.lastIndex, 0);
});

test('empty file', t => {
  const result = shell.sed('widget', 'wizzle', 'test/resources/sed/empty.txt');
  t.is(result.code, 0);
  t.is(result.toString(), '');
});

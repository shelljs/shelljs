const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const test = require('ava');

const shell = require('..');
const utils = require('./utils/utils');

const CWD = process.cwd();

test.beforeEach(t => {
  t.context.tmp = utils.getTempDir();
  shell.config.resetForTesting();
  shell.cp('-r', 'test/resources', t.context.tmp);
  process.chdir(CWD);
});

test.afterEach.always(t => {
  shell.rm('-rf', t.context.tmp);
});


//
// Invalids
//

test('no args', t => {
  const result = shell.ln();
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('too few args', t => {
  const result = shell.ln('file');
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('only an option', t => {
  const result = shell.ln('-f');
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('destination already exists', t => {
  const original = fs.readFileSync(`${t.context.tmp}/file2`, 'utf8');
  const result = shell.ln(`${t.context.tmp}/file1`, `${t.context.tmp}/file2`);
  t.truthy(shell.error());
  t.is(result.code, 1);
  t.is(fs.readFileSync(`${t.context.tmp}/file2`, 'utf8'), original);
});

test('-s does not replace an existing regular file without -f', t => {
  const dest = `${t.context.tmp}/file2`;
  const original = fs.readFileSync(dest, 'utf8');
  const result = shell.ln('-s', 'file1', dest);
  t.is(result.code, 1);
  t.is(result.stderr, 'ln: Destination file exists');
  t.false(fs.lstatSync(dest).isSymbolicLink());
  t.is(fs.readFileSync(dest, 'utf8'), original);
});

test(`preserves an existing destination symlink without -f`, t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/existing-link`;
    fs.symlinkSync('file2', dest);
    const target = fs.readFileSync(`${t.context.tmp}/file2`, 'utf8');
    const source = path.resolve(`${t.context.tmp}/file1`);
    let result = shell.ln(source, dest);
    t.is(result.code, 1);
    t.is(result.stderr, 'ln: Destination file exists');
    // Try again with '-s': it should also fail for the same reason.
    result = shell.ln('-s', source, dest);
    t.is(result.code, 1);
    t.is(result.stderr, 'ln: Destination file exists');
    // File is unchanged
    t.true(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.readlinkSync(dest), 'file2');
    t.is(fs.readFileSync(dest, 'utf8'), target);
    t.is(fs.readFileSync(`${t.context.tmp}/file2`, 'utf8'), target);
  });
});

test(`does not remove a source that is also the destination`, t => {
  utils.skipOnWin(t, () => {
    const file = path.resolve(`${t.context.tmp}/file1`);
    const original = fs.readFileSync(file, 'utf8');
    let result = shell.ln(file, file);
    t.is(result.code, 1);
    t.is(result.stderr, 'ln: Destination file exists');
    // Try again with '-s': it should also fail for the same reason.
    result = shell.ln('-s', file, file);
    t.is(result.code, 1);
    t.is(result.stderr, 'ln: Destination file exists');
    // File is unchanged
    t.true(fs.existsSync(file));
    t.false(fs.lstatSync(file).isSymbolicLink());
    t.is(fs.readFileSync(file, 'utf8'), original);
  });
});

test(`preserves an existing destination when the source is missing`, t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/file2`;
    const original = fs.readFileSync(dest, 'utf8');
    let result = shell.ln(path.resolve(`${t.context.tmp}/missing`), dest);
    t.is(result.code, 1);
    t.is(result.stderr, 'ln: Destination file exists');
    // Try again with '-s': it should also fail for the same reason.
    result = shell.ln('-s', path.resolve(`${t.context.tmp}/missing`), dest);
    t.is(result.code, 1);
    t.is(result.stderr, 'ln: Destination file exists');
    // File is unchanged
    t.true(fs.existsSync(dest));
    t.false(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.readFileSync(dest, 'utf8'), original);
  });
});

test('fatal mode preserves an existing destination', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/file2`;
    const original = fs.readFileSync(dest, 'utf8');
    shell.config.fatal = true;
    t.throws(() => shell.ln(`${t.context.tmp}/file1`, dest), {
      message: 'ln: Destination file exists',
    });
    t.is(fs.readFileSync(dest, 'utf8'), original);
  });
});

test('without -f an existing dangling symlink remains unchanged', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('missing-target', dest);
    const result = shell.ln(`${t.context.tmp}/file1`, dest);
    t.is(result.code, 1);
    t.true(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.readlinkSync(dest), 'missing-target');
  });
});

test('without -f a dangling symlink destination reports that it exists', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('missing-target', dest);
    const result = shell.ln('-s', 'file1', dest);
    t.is(result.code, 1);
    t.is(result.stderr, 'ln: Destination file exists');
    t.true(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.readlinkSync(dest), 'missing-target');
  });
});

test('-sf replaces a dangling symlink destination', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('missing-target', dest);
    const result = shell.ln('-sf', 'file1', dest);
    t.is(result.code, 0);
    t.is(shell.error(), null);
    t.true(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.readlinkSync(dest), 'file1');
    t.is(fs.readFileSync(dest, 'utf8'), fs.readFileSync(`${t.context.tmp}/file1`, 'utf8'));
    t.deepEqual(fs.readdirSync(t.context.tmp).filter(name => name.startsWith('.shelljs-ln-')), []);
  });
});

test('-f replaces a dangling symlink with a hard link', t => {
  utils.skipOnWin(t, () => {
    const source = `${t.context.tmp}/file1`;
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('missing-target', dest);
    const result = shell.ln('-f', source, dest);
    t.is(result.code, 0);
    t.is(shell.error(), null);
    t.false(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.statSync(dest).ino, fs.statSync(source).ino);
    t.is(fs.statSync(dest).dev, fs.statSync(source).dev);
    t.deepEqual(fs.readdirSync(t.context.tmp).filter(name => name.startsWith('.shelljs-ln-')), []);
  });
});

test('-f missing hardlink source leaves a dangling destination unchanged', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('old-missing-target', dest);
    const result = shell.ln('-f', `${t.context.tmp}/missing-source`, dest);
    t.is(result.code, 1);
    t.true(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.readlinkSync(dest), 'old-missing-target');
  });
});

test('-f rejects a directory hardlink source without removing a dangling destination', t => {
  utils.skipOnWin(t, () => {
    const dir = `${t.context.tmp}/source-dir`;
    const dest = `${t.context.tmp}/dangling-link`;
    fs.mkdirSync(dir);
    fs.symlinkSync('old-missing-target', dest);
    const result = shell.ln('-f', dir, dest);
    t.is(result.code, 1);
    t.is(fs.readlinkSync(dest), 'old-missing-target');
    t.true(fs.lstatSync(dir).isDirectory());
    t.deepEqual(fs.readdirSync(t.context.tmp).filter(name => name.startsWith('.shelljs-ln-')), []);
  });
});

test('-f reports a dangling hardlink source without overwriting a dangling destination', t => {
  utils.skipOnWin(t, () => {
    const source = `${t.context.tmp}/dangling-source`;
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('new-missing-target', source);
    fs.symlinkSync('old-missing-target', dest);
    const result = shell.ln('-f', source, dest);
    t.is(result.code, 1);
    t.is(fs.readlinkSync(source), 'new-missing-target');
    t.is(fs.readlinkSync(dest), 'old-missing-target');
  });
});

test('-sf reports a missing symbolic target without overwriting a dangling destination', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('old-missing-target', dest);
    const result = shell.ln('-sf', 'new-missing-target', dest);
    t.is(result.code, 1);
    t.is(fs.readlinkSync(dest), 'old-missing-target');
  });
});

test('rename permission failure preserves a dangling destination and cleans staging', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('old-missing-target', dest);
    const renameSync = fs.renameSync;
    fs.renameSync = (from, to) => {
      if (to === path.resolve(dest)) {
        const error = new Error('EPERM: injected rename failure');
        error.code = 'EPERM';
        throw error;
      }
      return renameSync(from, to);
    };
    try {
      const result = shell.ln('-sf', 'file1', dest);
      t.is(result.code, 1);
      t.regex(result.stderr, /EPERM/);
    } finally {
      fs.renameSync = renameSync;
    }
    t.is(fs.readlinkSync(dest), 'old-missing-target');
    t.deepEqual(fs.readdirSync(t.context.tmp).filter(name => name.startsWith('.shelljs-ln-')), []);
  });
});

test('a directory appearing before replacement is not removed', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('old-missing-target', dest);
    const renameSync = fs.renameSync;
    fs.renameSync = (from, to) => {
      if (to === path.resolve(dest)) {
        // Simulate a concurrent writer replacing the destination with a directory.
        fs.unlinkSync(to);
        fs.mkdirSync(to);
        fs.writeFileSync(path.join(to, 'marker'), 'keep');
      }
      return renameSync(from, to);
    };
    try {
      const result = shell.ln('-sf', 'file1', dest);
      t.is(result.code, 1);
    } finally {
      fs.renameSync = renameSync;
    }
    t.true(fs.lstatSync(dest).isDirectory());
    t.is(fs.readFileSync(`${dest}/marker`, 'utf8'), 'keep');
    t.deepEqual(fs.readdirSync(t.context.tmp).filter(name => name.startsWith('.shelljs-ln-')), []);
  });
});

test('-sf does not replace a cyclic destination symlink', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/cycle`;
    fs.symlinkSync('cycle', dest);
    t.throws(() => fs.statSync(dest), { code: 'ELOOP' });
    const result = shell.ln('-sf', 'file1', dest);
    t.is(result.code, 1);
    t.is(fs.readlinkSync(dest), 'cycle');
  });
});

test('-sf does not replace a symlink to an inaccessible target', t => {
  utils.skipOnWin(t, () => {
    if (process.getuid() === 0) {
      t.pass();
      return;
    }
    const dir = `${t.context.tmp}/hidden-dir`;
    const dest = `${t.context.tmp}/hidden-link`;
    fs.mkdirSync(dir);
    fs.writeFileSync(`${dir}/target`, 'preserve');
    fs.symlinkSync('hidden-dir/target', dest);
    fs.chmodSync(dir, 0o000);
    try {
      t.throws(() => fs.statSync(dest), { code: 'EACCES' });
      const result = shell.ln('-sf', 'file1', dest);
      t.is(result.code, 1);
      t.is(fs.readlinkSync(dest), 'hidden-dir/target');
    } finally {
      fs.chmodSync(dir, 0o700);
    }
    t.is(fs.readFileSync(`${dir}/target`, 'utf8'), 'preserve');
  });
});

test('-sf replaces a dangling link with a non-directory target component', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('file2/child', dest);
    t.throws(() => fs.statSync(dest), { code: 'ENOTDIR' });
    const result = shell.ln('-sf', 'file1', dest);
    t.is(result.code, 0);
    t.is(fs.readlinkSync(dest), 'file1');
  });
});

test('temporary link collision is retried without removing the existing entry', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    const collision = `${t.context.tmp}/.shelljs-ln-collision`;
    fs.symlinkSync('old-missing-target', dest);
    fs.writeFileSync(collision, 'keep');
    const randomUUID = crypto.randomUUID;
    let attempts = 0;
    crypto.randomUUID = () => {
      attempts++;
      return attempts === 1 ? 'collision' : 'fresh';
    };
    try {
      const result = shell.ln('-sf', 'file1', dest);
      t.is(result.code, 0);
      t.is(attempts, 2);
    } finally {
      crypto.randomUUID = randomUUID;
    }
    t.is(fs.readlinkSync(dest), 'file1');
    t.is(fs.readFileSync(collision, 'utf8'), 'keep');
    t.deepEqual(fs.readdirSync(t.context.tmp).filter(name => name.startsWith('.shelljs-ln-')), ['.shelljs-ln-collision']);
  });
});

test('temporary link collision retry is bounded and preserves both entries', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    const collision = `${t.context.tmp}/.shelljs-ln-collision`;
    fs.symlinkSync('old-missing-target', dest);
    fs.writeFileSync(collision, 'keep');
    const randomUUID = crypto.randomUUID;
    let attempts = 0;
    crypto.randomUUID = () => {
      attempts++;
      return 'collision';
    };
    try {
      const result = shell.ln('-sf', 'file1', dest);
      t.is(result.code, 1);
      t.regex(result.stderr, /EEXIST/);
      t.is(attempts, 3);
    } finally {
      crypto.randomUUID = randomUUID;
    }
    t.is(fs.readlinkSync(dest), 'old-missing-target');
    t.is(fs.readFileSync(collision, 'utf8'), 'keep');
  });
});

test('cleanup failure retains the primary rename error and original destination', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('old-missing-target', dest);
    const renameSync = fs.renameSync;
    const unlinkSync = fs.unlinkSync;
    let staged;
    fs.renameSync = (from, to) => {
      if (to === path.resolve(dest)) {
        staged = from;
        const err = new Error('EIO: primary injected rename failure');
        err.code = 'EIO';
        throw err;
      }
      return renameSync(from, to);
    };
    fs.unlinkSync = file => {
      if (file === staged) {
        const err = new Error('EACCES: secondary injected cleanup failure');
        err.code = 'EACCES';
        throw err;
      }
      return unlinkSync(file);
    };
    try {
      const result = shell.ln('-sf', 'file1', dest);
      t.is(result.code, 1);
      t.true(result.stderr.startsWith('ln: EIO: primary injected rename failure'));
      t.regex(result.stderr, /Unable to remove temporary link/);
      t.regex(result.stderr, /EACCES: secondary injected cleanup failure/);
    } finally {
      fs.renameSync = renameSync;
      fs.unlinkSync = unlinkSync;
    }
    t.is(fs.readlinkSync(dest), 'old-missing-target');
    t.is(fs.readlinkSync(staged), 'file1');
    fs.unlinkSync(staged);
  });
});

test('failed replacement does not clean an entry whose identity changed', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    const moved = `${t.context.tmp}/moved-link`;
    fs.symlinkSync('old-missing-target', dest);
    const renameSync = fs.renameSync;
    let staged;
    fs.renameSync = (from, to) => {
      if (to === path.resolve(dest)) {
        staged = from;
        renameSync(from, moved);
        fs.writeFileSync(from, 'changed entry; keep');
        const err = new Error('EIO: injected rename failure');
        err.code = 'EIO';
        throw err;
      }
      return renameSync(from, to);
    };
    try {
      const result = shell.ln('-sf', 'file1', dest);
      t.is(result.code, 1);
      t.true(result.stderr.startsWith('ln: EIO: injected rename failure'));
      t.regex(result.stderr, /Temporary link changed; not removed/);
    } finally {
      fs.renameSync = renameSync;
    }
    t.is(fs.readlinkSync(dest), 'old-missing-target');
    t.is(fs.readlinkSync(moved), 'file1');
    t.is(fs.readFileSync(staged, 'utf8'), 'changed entry; keep');
    fs.unlinkSync(staged);
  });
});

test('successful replacement needs no fallible cleanup', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/dangling-link`;
    fs.symlinkSync('old-missing-target', dest);
    const unlinkSync = fs.unlinkSync;
    let cleanupAttempted = false;
    fs.unlinkSync = file => {
      if (path.basename(file).startsWith('.shelljs-ln-')) {
        cleanupAttempted = true;
        throw new Error('Unexpected cleanup after committed rename');
      }
      return unlinkSync(file);
    };
    try {
      const result = shell.ln('-sf', 'file1', dest);
      t.is(result.code, 0);
      t.false(cleanupAttempted);
    } finally {
      fs.unlinkSync = unlinkSync;
    }
    t.is(fs.readlinkSync(dest), 'file1');
    t.deepEqual(fs.readdirSync(t.context.tmp).filter(name => name.startsWith('.shelljs-ln-')), []);
  });
});

test('-sf replaces a valid symlink without modifying its original target', t => {
  utils.skipOnWin(t, () => {
    const dest = `${t.context.tmp}/existing-link`;
    const original = `${t.context.tmp}/file2`;
    const originalContent = fs.readFileSync(original, 'utf8');
    fs.symlinkSync('file2', dest);
    const result = shell.ln('-sf', 'file1', dest);
    t.is(result.code, 0);
    t.true(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.readlinkSync(dest), 'file1');
    t.is(fs.readFileSync(original, 'utf8'), originalContent);
  });
});

test('-sf replaces a symlink to a directory without affecting the directory', t => {
  utils.skipOnWin(t, () => {
    const dir = `${t.context.tmp}/existing-dir`;
    const dest = `${t.context.tmp}/existing-link`;
    fs.mkdirSync(dir);
    fs.writeFileSync(`${dir}/marker`, 'keep');
    fs.symlinkSync('existing-dir', dest);
    const result = shell.ln('-sf', 'file1', dest);
    t.is(result.code, 0);
    t.true(fs.lstatSync(dest).isSymbolicLink());
    t.is(fs.readlinkSync(dest), 'file1');
    t.true(fs.lstatSync(dir).isDirectory());
    t.is(fs.readFileSync(`${dir}/marker`, 'utf8'), 'keep');
  });
});

test('permission-denied destination is not treated as absent', t => {
  utils.skipOnWin(t, () => {
    // A privileged process can access the directory despite its permissions.
    if (process.getuid() === 0) {
      t.pass();
      return;
    }
    const dir = `${t.context.tmp}/inaccessible-dir`;
    const dest = `${dir}/dangling-link`;
    fs.mkdirSync(dir);
    fs.symlinkSync('missing-target', dest);
    fs.chmodSync(dir, 0o000);
    try {
      const result = shell.ln('-sf', path.resolve(`${t.context.tmp}/file1`), dest);
      t.is(result.code, 1);
      t.regex(result.stderr, /EACCES|EPERM/);
    } finally {
      fs.chmodSync(dir, 0o700);
    }
    t.is(fs.readlinkSync(dest), 'missing-target');
  });
});

test('without -f an existing directory is preserved', t => {
  const dest = `${t.context.tmp}/existing-dir`;
  fs.mkdirSync(dest);
  const result = shell.ln('-s', 'file1', dest);
  t.is(result.code, 1);
  t.is(result.stderr, 'ln: Destination file exists');
  t.true(fs.lstatSync(dest).isDirectory());
});

test('a non-directory destination parent remains an error', t => {
  const source = `${t.context.tmp}/file1`;
  const result = shell.ln('-sf', path.resolve(source), `${source}/child`);
  t.is(result.code, 1);
  t.true(fs.lstatSync(source).isFile());
});

test('non-existent source', t => {
  const result = shell.ln(`${t.context.tmp}/noexist`, `${t.context.tmp}/linkfile1`);
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('non-existent source (-sf)', t => {
  const result = shell.ln('-sf', 'no/exist', `${t.context.tmp}/badlink`);
  t.truthy(shell.error());
  t.is(result.code, 1);
});

test('non-existent source (-f)', t => {
  const result = shell.ln('-f', 'noexist', `${t.context.tmp}/badlink`);
  t.truthy(shell.error());
  t.is(result.code, 1);
});

//
// Valids
//

test('basic usage', t => {
  const result = shell.ln(`${t.context.tmp}/file1`, `${t.context.tmp}/linkfile1`);
  t.truthy(fs.existsSync(`${t.context.tmp}/linkfile1`));
  t.is(
    fs.readFileSync(`${t.context.tmp}/file1`).toString(),
    fs.readFileSync(`${t.context.tmp}/linkfile1`).toString()
  );
  fs.writeFileSync(`${t.context.tmp}/file1`, 'new content 1');
  t.is(fs.readFileSync(`${t.context.tmp}/linkfile1`).toString(), 'new content 1');
  t.is(result.code, 0);
});

test('With glob', t => {
  shell.rm(`${t.context.tmp}/linkfile1`);
  const result = shell.ln(`${t.context.tmp}/fi*1`, `${t.context.tmp}/linkfile1`);
  t.truthy(fs.existsSync(`${t.context.tmp}/linkfile1`));
  t.is(
    fs.readFileSync(`${t.context.tmp}/file1`).toString(),
    fs.readFileSync(`${t.context.tmp}/linkfile1`).toString()
  );
  fs.writeFileSync(`${t.context.tmp}/file1`, 'new content 1');
  t.is(fs.readFileSync(`${t.context.tmp}/linkfile1`).toString(), 'new content 1');
  t.is(result.code, 0);
});

test('-s option', t => {
  utils.skipOnWinForEPERM(shell.ln.bind(shell, '-s', 'file2', `${t.context.tmp}/linkfile2`), () => {
    t.truthy(fs.existsSync(`${t.context.tmp}/linkfile2`));
    t.is(
      fs.readFileSync(`${t.context.tmp}/file2`).toString(),
      fs.readFileSync(`${t.context.tmp}/linkfile2`).toString()
    );
    fs.writeFileSync(`${t.context.tmp}/file2`, 'new content 2');
    t.is(fs.readFileSync(`${t.context.tmp}/linkfile2`).toString(), 'new content 2');
  });
});

test('Symbolic link directory test', t => {
  shell.mkdir(`${t.context.tmp}/ln`);
  shell.touch(`${t.context.tmp}/ln/hello`);
  const result = shell.ln('-s', 'ln', `${t.context.tmp}/dir1`);
  t.truthy(fs.existsSync(`${t.context.tmp}/ln/hello`));
  t.truthy(fs.existsSync(`${t.context.tmp}/dir1/hello`));
  t.is(result.code, 0);
});

test('To current directory', t => {
  shell.cd(t.context.tmp);
  let result = shell.ln('-s', './', 'dest');
  t.is(result.code, 0);
  shell.touch('testfile.txt');
  t.truthy(fs.existsSync('testfile.txt'));
  t.truthy(fs.existsSync('dest/testfile.txt'));
  shell.rm('-f', 'dest');
  shell.mkdir('dir1');
  shell.cd('dir1');
  result = shell.ln('-s', './', '../dest');
  t.is(result.code, 0);
  shell.touch('insideDir.txt');
  shell.cd('..');
  t.truthy(fs.existsSync('testfile.txt'));
  t.truthy(fs.existsSync('dest/testfile.txt'));
  t.truthy(fs.existsSync('dir1/insideDir.txt'));
  t.falsy(fs.existsSync('dest/insideDir.txt'));
  shell.cd('..');
});

test('-f option', t => {
  const result = shell.ln('-f', `${t.context.tmp}/file1.js`, `${t.context.tmp}/file2.js`);
  t.is(result.code, 0);
  t.truthy(fs.existsSync(`${t.context.tmp}/file2.js`));
  t.is(
    fs.readFileSync(`${t.context.tmp}/file1.js`).toString(),
    fs.readFileSync(`${t.context.tmp}/file2.js`).toString()
  );
  fs.writeFileSync(`${t.context.tmp}/file1.js`, 'new content js');
  t.is(fs.readFileSync(`${t.context.tmp}/file2.js`).toString(), 'new content js');
});

test('-sf option', t => {
  utils.skipOnWinForEPERM(shell.ln.bind(shell, '-sf', 'file1.txt', `${t.context.tmp}/file2.txt`), () => {
    t.truthy(fs.existsSync(`${t.context.tmp}/file2.txt`));
    t.is(
      fs.readFileSync(`${t.context.tmp}/file1.txt`).toString(),
      fs.readFileSync(`${t.context.tmp}/file2.txt`).toString()
    );
    fs.writeFileSync(`${t.context.tmp}/file1.txt`, 'new content txt');
    t.is(fs.readFileSync(`${t.context.tmp}/file2.txt`).toString(), 'new content txt');
  });
});

test('Abspath regression', t => {
  utils.skipOnWinForEPERM(shell.ln.bind(shell, '-sf', 'file1', path.resolve(`${t.context.tmp}/abspath`)), () => {
    t.truthy(fs.existsSync(`${t.context.tmp}/abspath`));
    t.is(
      fs.readFileSync(`${t.context.tmp}/file1`).toString(),
      fs.readFileSync(`${t.context.tmp}/abspath`).toString()
    );
    fs.writeFileSync(`${t.context.tmp}/file1`, 'new content 3');
    t.is(fs.readFileSync(`${t.context.tmp}/abspath`).toString(), 'new content 3');
  });
});

test('Relative regression', t => {
  utils.skipOnWinForEPERM(shell.ln.bind(shell, '-sf', 'file1.txt', `${t.context.tmp}/file2.txt`), () => {
    shell.mkdir('-p', `${t.context.tmp}/new`);
    // Move the symlink first, as the reverse confuses `mv`.
    shell.mv(`${t.context.tmp}/file2.txt`, `${t.context.tmp}/new/file2.txt`);
    shell.mv(`${t.context.tmp}/file1.txt`, `${t.context.tmp}/new/file1.txt`);
    t.truthy(fs.existsSync(`${t.context.tmp}/new/file2.txt`));
    t.is(
      fs.readFileSync(`${t.context.tmp}/new/file1.txt`).toString(),
      fs.readFileSync(`${t.context.tmp}/new/file2.txt`).toString()
    );
    fs.writeFileSync(`${t.context.tmp}/new/file1.txt`, 'new content txt');
    t.is(fs.readFileSync(`${t.context.tmp}/new/file2.txt`).toString(), 'new content txt');
  });
});

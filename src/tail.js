/* global Atomics, SharedArrayBuffer */
var fs = require('fs');
var common = require('./common');

common.register('tail', _tail, {
  canReceivePipe: true,
  cmdOptions: {
    'f': 'follow',
    'n': 'numLines',
  },
});

function output(data) {
  if (!data.length) {
    return;
  }
  try {
    // Write synchronously, since the follow loop blocks the event loop
    // and asynchronous stdout writes to a pipe would never flush.
    fs.writeSync(1, data);
  } catch (e) {
    if (e.code === 'EPIPE') {
      process.exit(0);
    }
    throw e;
  }
}

function followFiles(followed) {
  var sleep = new Int32Array(new SharedArrayBuffer(4));
  for (;;) {
    Atomics.wait(sleep, 0, 0, 100);
    followed.forEach(function (entry) {
      var stat;
      try {
        stat = common.statFollowLinks(entry.file);
      } catch (e) {
        stat = null;
      }
      if (!stat || !stat.isFile()) {
        // The file was rotated away or has not been recreated yet. Wait
        // for it to reappear, then read it from the beginning.
        entry.offset = 0;
        entry.ino = null;
        entry.dev = null;
        return;
      }
      if (entry.ino !== null &&
          (stat.ino !== entry.ino || stat.dev !== entry.dev)) {
        entry.offset = 0;
      }
      if (stat.size < entry.offset) {
        entry.offset = 0;
      }
      entry.ino = stat.ino;
      entry.dev = stat.dev;
      if (stat.size <= entry.offset) {
        return;
      }
      var fd;
      try {
        fd = fs.openSync(entry.file, 'r');
        var fdStat = fs.fstatSync(fd);
        if (!fdStat.isFile()) {
          entry.offset = 0;
          entry.ino = null;
          entry.dev = null;
          return;
        }
        if (fdStat.ino !== stat.ino || fdStat.dev !== stat.dev) {
          entry.offset = 0;
        }
        entry.ino = fdStat.ino;
        entry.dev = fdStat.dev;
        if (fdStat.size < entry.offset) {
          entry.offset = 0;
        }
        if (fdStat.size <= entry.offset) {
          return;
        }
        var buffer = Buffer.alloc(fdStat.size - entry.offset);
        var bytesRead = fs.readSync(fd, buffer, 0, buffer.length, entry.offset);
        entry.offset += bytesRead;
        output(buffer.subarray(0, bytesRead));
      } catch (e) {
        entry.offset = 0;
        entry.ino = null;
        entry.dev = null;
      } finally {
        if (fd !== undefined) {
          fs.closeSync(fd);
        }
      }
    });
  }
}

//@
//@ ### tail([{'-n': \<num\>},] file [, file ...])
//@ ### tail([{'-n': \<num\>},] file_array)
//@
//@ Available options:
//@
//@ + `-f`: Follow `file`s as they grow, printing appended data to stdout
//@ + `-n <num>`: Show the last `<num>` lines of `file`s
//@
//@ Examples:
//@
//@ ```javascript
//@ var str = tail({'-n': 1}, 'file*.txt');
//@ var str = tail('file1', 'file2');
//@ var str = tail(['file1', 'file2']); // same as above
//@ tail('-f', 'file.log'); // follow file.log as it grows
//@ tail('-fn', 20, 'file.log'); // show last 20 lines, then follow
//@ ```
//@
//@ Read the end of a `file`. Returns a [ShellString](#shellstringstr).
//@
//@ With `-f`, the last lines of each `file` (honoring `-n`) are printed to
//@ stdout, then `tail` blocks, printing data as it is appended to any of the
//@ `file`s until it is interrupted (e.g. with Ctrl-C). If a followed `file`
//@ is truncated or rotated, it is read from the beginning; if it temporarily
//@ disappears, `tail` waits for it to reappear. A `file` which is missing or
//@ a directory at startup, or piped input, is an error and `tail` returns
//@ without following anything.
function _tail(options, files) {
  var tail = [];
  var followed = [];
  var followError = false;
  var pipe = common.readFromPipe();

  var idx = 1;
  var plusOption = false;
  if (options.numLines === true) {
    idx = 2;
    if (arguments[1] && arguments[1][0] === '+') {
      plusOption = true;
    }
    options.numLines = Number(arguments[1]);
  } else if (options.numLines === false) {
    options.numLines = 10;
  }
  // arguments[0] is a json object
  if (arguments[0].numLines[0] === '+') {
    plusOption = true;
  }
  options.numLines = -1 * Math.abs(options.numLines);
  files = [].slice.call(arguments, idx);
  if (!files.length && !pipe) {
    common.error('no paths given');
    return '';
  }
  if (options.follow && (pipe || files.indexOf('-') !== -1)) {
    common.error('cannot follow standard input');
    return '';
  }

  if (pipe) {
    files.unshift('-');
  }

  var shouldAppendNewline = false;
  files.forEach(function (file) {
    if (file !== '-') {
      if (!fs.existsSync(file)) {
        common.error('no such file or directory: ' + file, {
          continue: !options.follow,
        });
        followError = true;
        return;
      }
      var stat = common.statFollowLinks(file);
      if (stat.isDirectory()) {
        common.error("error reading '" + file + "': Is a directory", {
          continue: !options.follow,
        });
        followError = true;
        return;
      }
      if (options.follow) {
        // Record the offset before reading the file, so data appended
        // while it is being read is not missed.
        followed.push({
          file,
          offset: stat.size,
          ino: stat.ino,
          dev: stat.dev,
        });
      }
    } else if (!pipe) {
      return;
    }

    var contents = file === '-' ? pipe : fs.readFileSync(file, 'utf8');
    if (options.numLines === 0 && !plusOption) {
      return;
    }

    var lines = contents.split('\n');
    if (lines[lines.length - 1] === '') {
      lines.pop();
      shouldAppendNewline = true;
    } else {
      shouldAppendNewline = false;
    }

    tail = tail.concat(plusOption
      ? lines.slice(Math.max(-options.numLines - 1, 0))
      : lines.slice(options.numLines));
  });

  if (shouldAppendNewline) {
    tail.push(''); // to add a trailing newline once we join
  }
  if (options.follow) {
    if (followError) {
      return '';
    }
    output(tail.join('\n'));
    followFiles(followed);
  }

  return tail.join('\n');
}

module.exports = _tail;

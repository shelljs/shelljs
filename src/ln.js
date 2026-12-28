var fs = require('fs');
var path = require('path');
var common = require('./common');

common.register('ln', _ln, {
  cmdOptions: {
    's': 'symlink',
    'f': 'force',
  },
});

//@
//@ ### ln([options,] source, dest)
//@
//@ Available options:
//@
//@ + `-s`: symlink
//@ + `-f`: force
//@
//@ Examples:
//@
//@ ```javascript
//@ ln('file', 'newlink');
//@ ln('-sf', 'file', 'existing');
//@ ```
//@
//@ Links `source` to `dest`. Use `-f` to force the link, should `dest` already
//@ exist. Returns a [ShellString](#shellstringstr) indicating success or
//@ failure.
//@
//@ With `-s`, a relative `source` is resolved from the directory containing
//@ the link. For example, `ln('-s', 'file', 'dir/link')` points to `dir/file`.
//@ To point to `file` in the current directory, use `ln('-s', '../file', 'dir/link')`.
function _ln(options, source, dest) {
  if (!source || !dest) {
    common.error('Missing <source> and/or <dest>');
  }

  source = String(source);
  var sourcePath = path.normalize(source).replace(RegExp(path.sep + '$'), '');
  var isAbsolute = (path.resolve(source) === sourcePath);
  dest = path.resolve(process.cwd(), String(dest));

  if (fs.existsSync(dest) && common.statFollowLinks(dest).isDirectory()) {
    dest = path.join(dest, path.basename(sourcePath));
  }

  var destinationExists;
  try {
    fs.lstatSync(dest);
    destinationExists = true;
  } catch (err) {
    destinationExists = false;
  }

  if (destinationExists) {
    if (!options.force) {
      common.error('Destination file exists');
    }

    fs.unlinkSync(dest);
  }

  if (options.symlink) {
    var isWindows = process.platform === 'win32';
    var linkType = isWindows ? 'file' : null;
    // Check the target relative to the link's directory, as the OS will when
    // following the link. Only Windows junctions need the resolved path below.
    var resolvedSourcePath = isAbsolute ? sourcePath : path.resolve(process.cwd(), path.dirname(dest), source);

    var resolvedSourceExists;
    try {
      fs.lstatSync(resolvedSourcePath);
      resolvedSourceExists = true;
    } catch (err) {
      resolvedSourceExists = false;
    }

    if (!resolvedSourceExists) {
      common.error('Source file does not exist', { continue: true });
    } else if (isWindows && common.statFollowLinks(resolvedSourcePath).isDirectory()) {
      linkType = 'junction';
    }

    try {
      fs.symlinkSync(linkType === 'junction' ? resolvedSourcePath : source, dest, linkType);
    } catch (err) {
      common.error(err.message);
    }
  } else {
    if (!fs.existsSync(source)) {
      common.error('Source file does not exist', { continue: true });
    }
    try {
      fs.linkSync(source, dest);
    } catch (err) {
      common.error(err.message);
    }
  }
  return '';
}
module.exports = _ln;

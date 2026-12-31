var crypto = require('crypto');
var fs = require('fs');
var path = require('path');
var common = require('./common');

// A failing existsSync alone cannot distinguish a missing target from other
// failures (such as permission denied or a symlink cycle).
function isDanglingSymlink(dest) {
  try {
    if (!common.statNoFollowLinks(dest).isSymbolicLink()) return false;
  } catch (err) {
    return false;
  }
  try {
    common.statFollowLinks(dest);
  } catch (err) {
    return err.code === 'ENOENT' || err.code === 'ENOTDIR';
  }
  return false;
}

// Stage only dangling-destination replacements. Creating a link is exclusive,
// so a collision never authorizes cleanup of the preexisting entry.
function createLink(dest, replaceDangling, create) {
  if (!replaceDangling) {
    create(dest);
    return;
  }

  var tempLink;
  for (var attempt = 0; attempt < 3; attempt++) {
    tempLink = path.join(path.dirname(dest), '.shelljs-ln-' + crypto.randomUUID());
    try {
      create(tempLink);
      break;
    } catch (err) {
      if (err.code !== 'EEXIST' || attempt === 2) throw err;
    }
  }

  // Record the created entry's identity before attempting the replacement.
  var identity = common.statNoFollowLinks(tempLink, { bigint: true });
  try {
    fs.renameSync(tempLink, dest);
  } catch (err) {
    // On failure, try to clean only the entry we created. Never mask the
    // primary rename error. This is not a guarantee against a hostile race.
    try {
      var current = common.statNoFollowLinks(tempLink, { bigint: true });
      if (current.dev === identity.dev && current.ino === identity.ino) {
        fs.unlinkSync(tempLink);
      } else {
        err.message += '\nTemporary link changed; not removed: ' + tempLink;
      }
    } catch (cleanupErr) {
      if (cleanupErr.code !== 'ENOENT') {
        err.message += '\nUnable to remove temporary link ' + tempLink + ': ' + cleanupErr.message;
      }
    }
    throw err;
  }
}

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

  var destExists = fs.existsSync(dest);
  var replaceDangling = !destExists && isDanglingSymlink(dest);
  if (destExists || replaceDangling) {
    if (!options.force) {
      common.error('Destination file exists');
    }

    if (!replaceDangling) fs.unlinkSync(dest);
  }

  if (options.symlink) {
    var isWindows = process.platform === 'win32';
    var linkType = isWindows ? 'file' : null;
    // Check the target relative to the link's directory, as the OS will when
    // following the link. Only Windows junctions need the resolved path below.
    var resolvedSourcePath = isAbsolute ? sourcePath : path.resolve(process.cwd(), path.dirname(dest), source);
    if (!fs.existsSync(resolvedSourcePath)) {
      common.error('Source file does not exist', { continue: !replaceDangling });
    } else if (isWindows && common.statFollowLinks(resolvedSourcePath).isDirectory()) {
      linkType = 'junction';
    }

    try {
      createLink(dest, replaceDangling, function (linkDest) {
        fs.symlinkSync(linkType === 'junction' ? resolvedSourcePath : source, linkDest, linkType);
      });
    } catch (err) {
      common.error(err.message);
    }
  } else {
    if (!fs.existsSync(source)) {
      common.error('Source file does not exist', { continue: !replaceDangling });
    }
    try {
      createLink(dest, replaceDangling, function (linkDest) {
        fs.linkSync(source, linkDest);
      });
    } catch (err) {
      common.error(err.message);
    }
  }
  return '';
}
module.exports = _ln;

var fs = require('fs');
var common = require('./common');

common.register('sed', _sed, {
  globStart: 3, // don't glob-expand regexes
  canReceivePipe: true,
  cmdOptions: {
    'i': 'inplace',
  },
});

//@
//@ ### sed([options,] search_regex, replacement, file [, file ...])
//@ ### sed([options,] search_regex, replacement, file_array)
//@
//@ Available options:
//@
//@ + `-i`: Replace contents of `file` in-place. _Note that no backups will be created!_
//@
//@ Examples:
//@
//@ ```javascript
//@ sed('-i', 'PROGRAM_VERSION', 'v0.1.3', 'source.js');
//@ ```
//@
//@ Reads an input string from `file`s, line by line, and performs a JavaScript `replace()` on
//@ each of the lines from the input string using the given `search_regex` and `replacement` string or
//@ function. Returns the new [ShellString](#shellstringstr) after replacement.
//@
//@ Note:
//@
//@ A string pattern is converted to a `RegExp` without flags. String patterns and
//@ regular expressions without the `g` flag replace only the first match on each
//@ line. To replace every match on each line, pass a global regular expression:
//@
//@ ```javascript
//@ sed(/PROGRAM_VERSION/g, 'v0.1.3', 'source.js');
//@ sed(new RegExp('PROGRAM_VERSION', 'g'), 'v0.1.3', 'source.js'); // same as above
//@ ```
//@
//@ Like unix `sed`, ShellJS `sed` supports capture groups. Capture groups are specified
//@ using the `$n` syntax:
//@
//@ ```javascript
//@ sed(/(\w+)\s(\w+)/, '$2, $1', 'file.txt');
//@ ```
//@
//@ Also, like unix `sed`, ShellJS `sed` runs replacements on each line from the input file
//@ (split by '\n') separately, so `search_regex`es that span more than one line (or include '\n')
//@ will not match anything and nothing will be replaced.
function _sed(options, regex, replacement, files) {
  // Check if this is coming from a pipe
  var pipe = common.readFromPipe();

  if (typeof replacement !== 'string' && typeof replacement !== 'function') {
    if (typeof replacement === 'number') {
      replacement = replacement.toString(); // fallback
    } else {
      common.error('invalid replacement string');
    }
  }

  // Convert all search strings to RegExp
  if (typeof regex === 'string') {
    regex = RegExp(regex);
  }

  if (!files && !pipe) {
    common.error('no files given');
  }

  files = [].slice.call(arguments, 3);

  if (pipe) {
    files.unshift('-');
  }

  var sed = [];
  files.forEach(function (file) {
    if (!fs.existsSync(file) && file !== '-') {
      common.error('no such file or directory: ' + file, 2, { continue: true });
      return;
    } else if (file !== '-' && common.statFollowLinks(file).isDirectory()) {
      common.error(file + ': Is a directory', 2, { continue: true });
      return;
    }

    var contents = file === '-' ? pipe : fs.readFileSync(file, 'utf8');
    var lines = contents.split('\n');
    var hasTrailingNewline = contents.endsWith('\n');
    if (hasTrailingNewline) {
      lines.pop(); // The final split element is not an input line.
    }
    var result = lines.map(function (line) {
      return line.replace(regex, replacement);
    }).join('\n');
    if (hasTrailingNewline) {
      // The removed split sentinel used to leave sticky regexes at index zero.
      // Preserve that state across files/calls without another replacement.
      if (regex && regex.sticky) {
        regex.lastIndex = 0;
      }
      result += '\n';
    }

    sed.push(result);

    if (options.inplace) {
      fs.writeFileSync(file, result, 'utf8');
    }
  });

  if (options.inplace) {
    return '';
  } else {
    // Separate file outputs with a single newline (unix sed). Do not insert an
    // extra separator when a file already ends with '\n' (avoids blank lines).
    return sed.map(function (chunk, i) {
      if (i === sed.length - 1) {
        return chunk;
      }
      return chunk.endsWith('\n') ? chunk : chunk + '\n';
    }).join('');
  }
}
module.exports = _sed;

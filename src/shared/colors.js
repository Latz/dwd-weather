/**
 * ANSI color constants for terminal output
 */

function getColors(noColor = false) {
  if (noColor) {
    return {
      reset: '',
      bold: '',
      cyan: '',
      yellow: '',
      red: '',
      brightYellow: '',
      brightRed: '',
      dim: ''
    };
  }

  return {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    cyan: '\x1b[36m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    brightYellow: '\x1b[1;33m',
    brightRed: '\x1b[1;31m',
    dim: '\x1b[2m'
  };
}

export {
  getColors
};

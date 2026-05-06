const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const INTERVAL_MS = 80;

/**
 * Simple stderr spinner. Falls back to plain lines when stderr is not a TTY.
 *
 * Usage:
 *   const spinner = createSpinner('Loading...');
 *   spinner.start();
 *   // ... await work ...
 *   spinner.succeed('Done');
 *   // or
 *   spinner.fail('Something went wrong');
 */
function createSpinner(text) {
  const isTTY = process.stderr.isTTY;
  let frameIdx = 0;
  let timer = null;

  function render(prefix, msg) {
    if (isTTY) {
      process.stderr.write(`\r${prefix} ${msg}\x1b[0K`);
    }
  }

  return {
    start() {
      if (!isTTY) {
        process.stderr.write(`${text}\n`);
        return;
      }
      timer = setInterval(() => {
        process.stderr.write(`\r\x1b[36m${FRAMES[frameIdx % FRAMES.length]}\x1b[0m ${text}\x1b[0K`);
        frameIdx++;
      }, INTERVAL_MS);
    },

    succeed(msg = text) {
      if (timer) { clearInterval(timer); timer = null; }
      if (isTTY) {
        process.stderr.write(`\r\x1b[32m✓\x1b[0m ${msg}\x1b[0K\n`);
      }
      // non-TTY: already printed start text, no extra line needed
    },

    fail(msg = text) {
      if (timer) { clearInterval(timer); timer = null; }
      if (isTTY) {
        process.stderr.write(`\r\x1b[31m✗\x1b[0m ${msg}\x1b[0K\n`);
      } else {
        process.stderr.write(`Error: ${msg}\n`);
      }
    },

    update(msg) {
      text = msg;
    }
  };
}

export { createSpinner };

'use strict';
/* name, what it is, one checked fact, language, has a demo, link */
const SITE = {
  url: 'https://github.com/machine-made/',
  flat: [
    'pi-effort',
    'type',
    'pdf-next',
    'vscode-pdf-next',
    'vscode-diff-next',
    'fortran-lsp',
    'nanochat-rs',
    'pi-rethread',
  ],
  pit: { 'nebula-quanta': 0.62, 'bun-do': 0.6, 'minuit2-rs': 0.5, alexandria: 0.12 },
  groups: [
    [
      'Science and numerics',
      [
        ['minuit2-rs', 'CERN ROOT Minuit2 in Rust', 'Tested against ROOT itself', 'Rust', 1],
        ['libsvm-rs', 'LIBSVM in Rust', 'Checked against the C build', 'Rust', 1],
        ['liblinear-rs', 'LIBLINEAR in Rust', '158 saved cases, same bits as C', 'Rust', 1],
        ['osqp-rs', 'OSQP in Rust', '395 saved cases, same bits as C', 'Rust', 1],
        ['nebula-quanta', 'Barnes-Hut N-body simulation', '20,000 bodies; same seed, same frames', 'Rust'],
        ['nanochat-rs', 'small language models trained in Rust', 'Pure Rust on the CPU, or CUDA through tch', 'Rust'],
      ],
    ],
    [
      'Tools for agents',
      [
        ['alexandria', 'a research library agents search over MCP', 'Every hit carries its citation key', 'Python'],
        ['bun-do', 'a todo list for people and agents', 'Plain JSON files, no account', 'Bun'],
        ['fortran-lsp', 'Fortran for Claude', 'gfortran checks every edit', 'Python'],
        ['pi-effort', 'thinking effort for Pi', 'Two commands: /effort and /fast', 'TypeScript'],
        ['pi-rethread', 'hand work to a fresh Pi session', 'A letter to the next session, and a ledger', 'TypeScript'],
        ['tex2speech', 'LaTeX and Markdown as spoken words', 'Reads maths the way a person says it', 'Rust'],
      ],
    ],
    [
      'Desktop and type',
      [
        ['pdf-next', 'a PDF viewer that reloads when the file changes', 'Windows, macOS and Linux', 'JavaScript'],
        ['vscode-pdf-next', 'PDF viewing in VS Code', 'Night mode and live reload', 'JavaScript'],
        ['vscode-diff-next', 'branch and workspace diffs in VS Code', 'Also between two repositories', 'TypeScript'],
        ['type', 'Weft, Sans, Heddle and Warp, made by code', 'Free under the SIL Open Font License', 'Python'],
      ],
      'f',
    ],
  ],
};

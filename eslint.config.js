module.exports = [
  {
    ignores: ["eslint.config.js", ".claude/worktrees/**"],
  },
  ...require("eslint-config-next/core-web-vitals"),
  ...require("eslint-config-next/typescript"),
];

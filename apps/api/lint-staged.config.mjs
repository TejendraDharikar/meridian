const config = {
  "*.{ts,tsx,mjs}": ["eslint --fix --max-warnings=0", "prettier --write"],
  "*.{json,md,css,yaml,yml}": "prettier --write",
};

export default config;

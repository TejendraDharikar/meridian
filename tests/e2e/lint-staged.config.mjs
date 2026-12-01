const config = {
  "*.{ts,mjs}": ["eslint --fix --max-warnings=0", "prettier --write"],
  "*.{json,md}": "prettier --write",
};

export default config;

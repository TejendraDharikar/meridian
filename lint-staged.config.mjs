// Files inside apps/* use the lint-staged config in that app (nearest config wins).
export default {
  "*": "prettier --write --ignore-unknown",
};

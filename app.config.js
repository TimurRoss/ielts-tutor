module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    githubRepository: process.env.IELTS_GITHUB_REPOSITORY?.trim() || config.extra?.githubRepository,
  },
});

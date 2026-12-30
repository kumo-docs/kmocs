module.exports = {
  title: 'Multi-root site',
  url: 'https://multi-root.example.com',
  baseUrl: '/',
  onBrokenLinks: 'warn',
  presets: [
    [
      '@kumodocs/preset-classic',
      {
        docs: {},
        blog: false,
        theme: {},
      },
    ],
  ],
};

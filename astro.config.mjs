// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap, { ChangeFreqEnum } from '@astrojs/sitemap';

const legacyGameRedirects = {
  '/game/type-invaders': '/game/retro-invaders',
  '/game/typing-hero': '/game/rhythm-beat',
  '/game/typing-racer': '/game/space-racer',
  '/game/type-attack': '/game/laser-turret',
  '/game/word-slicer': '/game/neon-ninja',
  '/game/type-fighter': '/game/street-fighter',
  '/game/nitro-typer': '/game/speed-typer-pro',
  '/game/ghost-typer': '/game/ghost-buster',
  '/game/typing-royale': '/game/gladiator-arena',
  '/game/meteor-type': '/game/meteor-strike',
  '/game/space-type': '/game/type-defender',
  '/game/matrix-type': '/game/cyber-hacker',
};

const excludedSitemapPaths = [
  '/404',
  '/500',
  '/505',
  '/about-us',
  '/contact-us',
  '/privacy-policy',
  '/terms-and-conditions',
  ...Object.keys(legacyGameRedirects),
];

// https://astro.build/config
export default defineConfig({
  site: 'https://typinggamezone.com',
  redirects: legacyGameRedirects,
  integrations: [
    sitemap({
      filter: (page) => !excludedSitemapPaths.some((path) => page.includes(path)),
      serialize(item) {
        if (item.url === 'https://typinggamezone.com/' || item.url === 'https://typinggamezone.com') {
          item.changefreq = ChangeFreqEnum.DAILY;
          item.priority = 1.0;
        } else if (/(\/arcade|\/practice|\/speed-test|\/leaderboards|\/faq)/.test(item.url)) {
          item.changefreq = ChangeFreqEnum.DAILY;
          item.priority = 0.9;
        } else if (/\/game\//.test(item.url)) {
          item.changefreq = ChangeFreqEnum.WEEKLY;
          item.priority = 0.85;
        } else {
          item.changefreq = ChangeFreqEnum.MONTHLY;
          item.priority = 0.7;
        }
        item.lastmod = new Date().toISOString();
        return item;
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});



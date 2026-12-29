import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const githubSubpath = process.env.GITHUB_PAGES === 'true' && !process.env.GITHUB_PAGES_CUSTOM_DOMAIN;
if (githubSubpath && !repo) throw Error('GITHUB_REPOSITORY absent : impossible de calculer la base GitHub Pages');
export default defineConfig({
  plugins: [react()],
  base: githubSubpath ? `/${repo}/` : '/',
  build: {outDir:'dist',emptyOutDir:true,manifest:true}
});

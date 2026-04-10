import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const repoName = 'Transit-Pulse-New';
const isGithubActions = process.env.GITHUB_ACTIONS === 'true';

export default defineConfig({
  base: isGithubActions ? `/${repoName}/` : '/',
  plugins: [react()],
  server: {
    port: 3001
  }
});

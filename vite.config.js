import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');

    return {
        plugins: [react()],
        server: {
            proxy: {
                '/api/mb': {
                    target: 'https://musicbrainz.org/ws/2',
                    changeOrigin: true,
                    rewrite: (path) => path.replace(/^\/api\/mb/, ''),
                    headers: {
                        'User-Agent': env.VITE_MB_USER_AGENT || 'MusicMap/1.0.0 (fallback@example.com)',
                    },
                },
                '/api/qobuz': {
                    target: `http://localhost:${env.PORT || 3001}`,
                    changeOrigin: true,
                    rewrite: (path) => path.replace(/^\/api\/qobuz/, ''),
                },
                // NEW
                '/api/artists': {
                    target: `http://localhost:${env.PORT || 3001}`,
                    changeOrigin: true,
                    // no rewrite — Express routes are already mounted at /api/artists
                },
            },
        },
    };
});
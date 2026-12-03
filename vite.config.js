import { loadEnv } from 'vite';
import uni from '@dcloudio/vite-plugin-uni';
import path from 'path';
// import viteCompression from 'vite-plugin-compression';
import uniReadPagesV3Plugin from './sheep/router/utils/uni-read-pages-v3';
import mpliveMainfestPlugin from './sheep/libs/mplive-manifest-plugin';


// https://vitejs.dev/config/
export default (command, mode) => {
	const env = loadEnv(mode, __dirname, 'SHOPRO_');
	return {
		envPrefix: "SHOPRO_",
		plugins: [
			{
				name: 'uni-h5-history-fallback',
				configureServer(server) {
					server.middlewares.use((req, _res, next) => {
						if (
							req.method === 'GET' &&
							req.url &&
							req.url.startsWith('/pages/') &&
							req.headers.accept &&
							req.headers.accept.includes('text/html') &&
							!/\.(vue|js|ts|css|scss|json|png|jpg|jpeg|gif|svg|ico)(\?|$)/.test(req.url)
						) {
							req.url = '/index.html';
						}
						next();
					});
				},
			},
			uni(),
			// viteCompression({
			// 	verbose: false
			// }),
			uniReadPagesV3Plugin({
				pagesJsonDir: path.resolve(__dirname, './pages.json'),
				includes: ['path', 'aliasPath', 'name', 'meta'],
			}),
			mpliveMainfestPlugin(env.SHOPRO_MPLIVE_ON)
		],
		server: {
			host: true,
			// open: true,
			port: env.SHOPRO_DEV_PORT,
			hmr: {
				overlay: true,
			},
		},
	};
};
